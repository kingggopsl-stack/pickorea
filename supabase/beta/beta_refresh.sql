-- Pickorea v2 베타 스키마 (자동 생성: node supabase/beta/build.mjs). 직접 고치지 말고 build.mjs 를 고친다.
-- Supabase SQL Editor 에서 한 번에 실행. 운영 public 스키마는 바꾸지 않는다 (읽어서 복사만).
-- 다시 만들려면: drop schema beta cascade; 후 이 파일을 다시 실행.
begin;
-- [주의] 2026-12-07부터 beta 가 운영 DB 다. 이 파일을 실행하면 운영 v2 답변이 모두 사라진다. 쓰지 말 것
-- 기존 beta 를 지우고 운영 public 에서 새로 복사한다 (beta 에만 있던 데이터는 사라진다)
drop schema if exists beta cascade;
create schema beta;
grant usage on schema beta to anon, authenticated, service_role;

-- Pickorea 스키마: 테이블 7개 (questions, answers, answer_items, items, item_aliases, likes, reports)
-- + 운영용 banned_words. 규칙의 근거는 docs/spec.md Part 1 §6.


create type beta.category as enum ('memory', 'food', 'daily', 'shop', 'hobby');

-- 질문: 운영자만 발행 (Supabase 대시보드)
create table beta.questions (
  id           bigint generated always as identity primary key,
  category     beta.category not null,
  title        text not null check (char_length(title) between 2 and 80),
  description  text check (description is null or char_length(description) <= 120),
  placeholder  text,                                  -- 입력칸 힌트. 예: '곡 제목 - 가수'
  item_noun    text not null default '항목',            -- '곡', '음식' → "최대 5곡", "많이 언급된 곡"
  max_items    smallint not null default 5 check (max_items between 1 and 10),
  opens_at     timestamptz not null default now(),
  closes_at    timestamptz not null default now() + interval '7 days',
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  check (closes_at > opens_at)
);
create index questions_open_idx on beta.questions (opens_at desc) where is_published;

-- 답변: 한 기기당 한 질문에 1개
create table beta.answers (
  id           uuid primary key default gen_random_uuid(),
  question_id  bigint not null references beta.questions on delete cascade,
  device_id    uuid not null,                         -- 공개 금지 (컬럼 권한으로 막음)
  nickname     text not null check (char_length(nickname) between 2 and 12),
  note         text check (note is null or char_length(note) <= 60),
  ip_hash      text,                                  -- 공개 금지. 30일 후 null
  is_hidden    boolean not null default false,        -- 신고 3건 또는 운영자 숨김
  is_pending   boolean not null default false,        -- 같은 IP 해시 하루 20개 초과 시 보류
  like_count   integer not null default 0,
  report_count integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (question_id, device_id)
);
create index answers_question_created_idx on beta.answers (question_id, created_at desc);
create index answers_device_idx on beta.answers (device_id);
create index answers_ip_hash_idx on beta.answers (ip_hash, created_at) where ip_hash is not null;

-- 항목: 질문별로 따로 관리. 표시명 = 처음 적힌 그대로
create table beta.items (
  id           bigint generated always as identity primary key,
  question_id  bigint not null references beta.questions on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  normalized   text not null,
  created_at   timestamptz not null default now()
);
create index items_question_idx on beta.items (question_id);

-- 별칭: 정리값 → 항목. 새 항목은 자기 정리값을 별칭으로 갖는다. 병합은 merge_items()
create table beta.item_aliases (
  question_id bigint not null references beta.questions on delete cascade,
  normalized  text not null,
  item_id     bigint not null references beta.items on delete cascade,
  primary key (question_id, normalized)
);
create index item_aliases_item_idx on beta.item_aliases (item_id);

-- 답변 속 항목. 한 답변 안 같은 항목은 1번만 (primary key)
create table beta.answer_items (
  answer_id uuid not null references beta.answers on delete cascade,
  item_id   bigint not null references beta.items on delete cascade,
  raw_text  text not null check (char_length(raw_text) between 1 and 40),  -- 사용자가 쓴 원문
  position  smallint not null,
  primary key (answer_id, item_id)
);
create index answer_items_item_idx on beta.answer_items (item_id);

create table beta.likes (
  answer_id  uuid not null references beta.answers on delete cascade,
  device_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (answer_id, device_id)
);

create table beta.reports (
  answer_id  uuid not null references beta.answers on delete cascade,
  device_id  uuid not null,
  reason     text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (answer_id, device_id)
);

-- 금칙어 (운영자가 대시보드에서 추가). 공백을 뺀 글자에 포함되면 차단
create table beta.banned_words (
  word text primary key check (word = lower(word) and word !~ '\s')
);

-- 표기 통일, 금칙어, 집계 뷰, 답변 등록·공감·신고 RPC.

-- 1. 정리값: NFC → 앞뒤 공백 제거 → 영문 소문자 → 공백·특수문자(· - ( )) 제거
--    src/lib/normalize.ts 와 같은 규칙. tests/unit/normalize.test.ts 의 표로 맞춘다.
create or replace function beta.normalize_item(t text)
returns text language sql immutable parallel safe as $$
  select regexp_replace(
    lower(btrim(normalize(coalesce(t, ''), NFC))),
    '[[:space:] 　·・‧()\-]+', '', 'g')
$$;

-- 2. 금칙어·개인정보 패턴
create or replace function beta.contains_banned(t text)
returns boolean language sql stable as $$
  with s as (select lower(regexp_replace(coalesce(t, ''), '[[:space:]]+', '', 'g')) as v)
  select
    -- 전화번호 (010-1234-5678, 01012345678, 02-123-4567)
    coalesce(t, '') ~ '0\d{1,2}[ .\-]?\d{3,4}[ .\-]?\d{4}'
    -- 이메일
    or coalesce(t, '') ~* '[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}'
    -- URL
    or coalesce(t, '') ~* '(https?://|www\.|[a-z0-9\-]+\.(com|net|org|kr|io|co|me|ly|gg)(/|\y))'
    or exists (select 1 from beta.banned_words b, s where position(b.word in s.v) > 0)
  from s
$$;

-- 3. 집계: 항목별 언급 수 = 그 항목이 들어간 (숨김·보류 아닌) 답변 수
create or replace view beta.item_mentions with (security_invoker = true) as
select i.question_id,
       i.id                  as item_id,
       i.display_name,
       count(*)::int         as mentions,
       min(a.created_at)     as first_mentioned_at
from beta.items i
join beta.answer_items ai on ai.item_id = i.id
join beta.answers a       on a.id = ai.answer_id
where not a.is_hidden and not a.is_pending
group by i.id;

create or replace view beta.question_stats with (security_invoker = true) as
select q.id as question_id,
       (select count(*)::int from beta.answers a
         where a.question_id = q.id and not a.is_hidden and not a.is_pending) as answer_count
from beta.questions q;

-- 순위: 언급 수 내림차순, 동률이면 먼저 언급된 항목이 위
create or replace function beta.item_ranking(p_question_id bigint)
returns table (rank int, item_id bigint, display_name text, mentions int)
language sql stable as $$
  select (row_number() over (order by m.mentions desc, m.first_mentioned_at asc, m.item_id asc))::int,
         m.item_id, m.display_name, m.mentions
  from beta.item_mentions m
  where m.question_id = p_question_id
$$;

-- TOP: 언급 2회 이상만. (답변 10개 미만이면 비공개 — 앱에서 answer_count 로 판단)
create or replace function beta.get_top(p_question_id bigint, p_limit int default 20)
returns table (rank int, item_id bigint, display_name text, mentions int)
language sql stable as $$
  select r.rank, r.item_id, r.display_name, r.mentions
  from beta.item_ranking(p_question_id) r
  where r.mentions >= 2
  order by r.rank
  limit least(greatest(p_limit, 1), 50)
$$;

-- 피드 미리보기: 질문 여러 개의 상위 항목 (TOP 규칙과 같음)
create or replace function beta.get_previews(p_question_ids bigint[], p_limit int default 3)
returns table (question_id bigint, rank int, display_name text, mentions int)
language sql stable as $$
  select q.qid, t.rank, t.display_name, t.mentions
  from unnest(p_question_ids) as q(qid)
  cross join lateral beta.get_top(q.qid, p_limit) t
$$;

-- 자동완성: 정리값 부분 일치, 언급 수 순 5개
create or replace function beta.search_items(p_question_id bigint, p_query text)
returns table (item_id bigint, display_name text, mentions int)
language sql stable as $$
  select m.item_id, m.display_name, m.mentions
  from beta.item_mentions m
  where m.question_id = p_question_id
    and char_length(beta.normalize_item(p_query)) >= 1
    and beta.normalize_item(m.display_name) like '%' || beta.normalize_item(p_query) || '%'
  order by (beta.normalize_item(m.display_name) like beta.normalize_item(p_query) || '%') desc,
           m.mentions desc, m.first_mentioned_at asc
  limit 5
$$;

-- 한 답변의 항목별 현재 순위 (S4 등록 완료, S5)
create or replace function beta.answer_item_ranks(p_answer_id uuid)
returns table (item_id bigint, raw_text text, display_name text, rank int, mentions int, item_position smallint)
language sql stable as $$
  select ai.item_id, ai.raw_text, i.display_name, r.rank, coalesce(r.mentions, 0), ai.position
  from beta.answer_items ai
  join beta.answers a on a.id = ai.answer_id
  join beta.items i   on i.id = ai.item_id
  left join beta.item_ranking(a.question_id) r on r.item_id = ai.item_id
  where ai.answer_id = p_answer_id
  order by ai.position
$$;

-- 4. 답변 등록·수정 (서버 전용: service_role)
--    오류는 P0001 + 메시지 코드로 던진다. 앱은 src/lib/errors.ts 에서 문구로 바꾼다.
create or replace function beta.submit_answer(
  p_question_id bigint,
  p_device_id   uuid,
  p_ip_hash     text,
  p_nickname    text,
  p_items       text[],
  p_note        text
) returns jsonb
language plpgsql security definer set search_path = beta as $$
declare
  q          beta.questions;
  v_answer   beta.answers;
  v_is_edit  boolean := false;
  v_pending  boolean := false;
  v_items    text[];
  v_raw      text;
  v_norm     text;
  v_seen     text[] := '{}';
  v_item_id  bigint;
  v_pos      int := 0;
  v_answer_id uuid;
begin
  select * into q from questions where id = p_question_id and is_published;
  if not found then raise exception 'question_not_found'; end if;
  if now() < q.opens_at or now() >= q.closes_at then raise exception 'question_closed'; end if;

  p_nickname := btrim(coalesce(p_nickname, ''));
  p_note := nullif(btrim(coalesce(p_note, '')), '');
  if char_length(p_nickname) not between 2 and 12 then raise exception 'invalid_nickname'; end if;
  if p_note is not null and char_length(p_note) > 60 then raise exception 'note_too_long'; end if;

  select array_agg(btrim(x) order by ord) into v_items
  from unnest(coalesce(p_items, '{}')) with ordinality as t(x, ord)
  where btrim(x) <> '';
  if v_items is null or cardinality(v_items) > q.max_items then raise exception 'invalid_items'; end if;

  if contains_banned(p_nickname) or contains_banned(p_note) then raise exception 'banned_content'; end if;
  foreach v_raw in array v_items loop
    if char_length(v_raw) > 40 then raise exception 'item_too_long'; end if;
    if contains_banned(v_raw) then raise exception 'banned_content'; end if;
  end loop;

  -- IP 해시는 30일 후 지운다 (pg_cron 없이 등록 때마다 정리)
  update answers set ip_hash = null
  where ip_hash is not null and created_at < now() - interval '30 days';

  select * into v_answer from answers
  where question_id = q.id and device_id = p_device_id
  for update;

  if found then
    v_is_edit := true;
    v_answer_id := v_answer.id;
    update answers set nickname = p_nickname, note = p_note, updated_at = now()
    where id = v_answer_id;
    delete from answer_items where answer_id = v_answer_id;
  else
    if p_ip_hash is not null and (
      select count(*) from answers
      where ip_hash = p_ip_hash and created_at > now() - interval '1 day') >= 20 then
      v_pending := true;
    end if;
    insert into answers (question_id, device_id, nickname, note, ip_hash, is_pending)
    values (q.id, p_device_id, p_nickname, p_note, p_ip_hash, v_pending)
    returning id into v_answer_id;
  end if;

  foreach v_raw in array v_items loop
    v_norm := normalize_item(v_raw);
    continue when v_norm = '' or v_norm = any (v_seen);
    v_seen := v_seen || v_norm;

    -- 같은 항목이 동시에 처음 들어오는 경우를 막는 잠금
    perform pg_advisory_xact_lock(hashtextextended(q.id::text || ':' || v_norm, 0));
    select item_id into v_item_id from item_aliases
    where question_id = q.id and normalized = v_norm;
    if not found then
      insert into items (question_id, display_name, normalized)
      values (q.id, v_raw, v_norm) returning id into v_item_id;
      insert into item_aliases (question_id, normalized, item_id) values (q.id, v_norm, v_item_id);
    end if;

    v_pos := v_pos + 1;
    insert into answer_items (answer_id, item_id, raw_text, position)
    values (v_answer_id, v_item_id, v_raw, v_pos)
    on conflict (answer_id, item_id) do nothing;  -- 다른 정리값이 같은 항목(별칭)에 연결된 경우
  end loop;

  if v_pos = 0 then raise exception 'invalid_items'; end if;

  return jsonb_build_object('answer_id', v_answer_id, 'is_edit', v_is_edit,
                            'pending', coalesce(v_answer.is_pending, v_pending));
end $$;

create or replace function beta.delete_answer(p_answer_id uuid, p_device_id uuid)
returns boolean language plpgsql security definer set search_path = beta as $$
begin
  delete from answers where id = p_answer_id and device_id = p_device_id;
  return found;
end $$;

create or replace function beta.toggle_like(p_answer_id uuid, p_device_id uuid)
returns jsonb language plpgsql security definer set search_path = beta as $$
declare v_liked boolean; v_count int;
begin
  if not exists (select 1 from answers where id = p_answer_id and not is_hidden) then
    raise exception 'answer_not_found';
  end if;
  delete from likes where answer_id = p_answer_id and device_id = p_device_id;
  if found then
    v_liked := false;
    update answers set like_count = greatest(like_count - 1, 0) where id = p_answer_id
    returning like_count into v_count;
  else
    insert into likes (answer_id, device_id) values (p_answer_id, p_device_id);
    v_liked := true;
    update answers set like_count = like_count + 1 where id = p_answer_id
    returning like_count into v_count;
  end if;
  return jsonb_build_object('liked', v_liked, 'like_count', v_count);
end $$;

-- 신고 3건이면 자동 숨김 → 운영자가 24시간 안에 검토 (is_hidden 되돌리기 가능)
create or replace function beta.report_answer(p_answer_id uuid, p_device_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = beta as $$
declare v_count int; v_hidden boolean;
begin
  if not exists (select 1 from answers where id = p_answer_id) then
    raise exception 'answer_not_found';
  end if;
  insert into reports (answer_id, device_id, reason)
  values (p_answer_id, p_device_id, nullif(btrim(coalesce(p_reason, '')), ''))
  on conflict do nothing;
  if found then
    update answers set report_count = report_count + 1,
                       is_hidden = is_hidden or report_count + 1 >= 3
    where id = p_answer_id
    returning report_count, is_hidden into v_count, v_hidden;
  else
    select report_count, is_hidden into v_count, v_hidden from answers where id = p_answer_id;
  end if;
  return jsonb_build_object('report_count', v_count, 'hidden', v_hidden);
end $$;

-- 5. 운영자용: 항목 병합 (from → into). 지난 답변까지 다시 집계된다.
--    대시보드 SQL 편집기에서: select merge_items(12, 3);
create or replace function beta.merge_items(p_from bigint, p_into bigint)
returns void language plpgsql security definer set search_path = beta as $$
begin
  if p_from = p_into then return; end if;
  if (select question_id from items where id = p_from) is distinct from
     (select question_id from items where id = p_into) then
    raise exception 'different_questions';
  end if;
  -- 두 항목을 모두 가진 답변은 from 쪽을 지운다 (한 답변 안 중복 1회)
  delete from answer_items af
  where af.item_id = p_from
    and exists (select 1 from answer_items ai where ai.answer_id = af.answer_id and ai.item_id = p_into);
  update answer_items set item_id = p_into where item_id = p_from;
  update item_aliases set item_id = p_into where item_id = p_from;
  delete from items where id = p_from;
end $$;

-- 보안: 브라우저(anon)는 DB에 직접 쓰지 못한다. 쓰기는 service_role 이 부르는 RPC만.
-- 읽기는 RLS로 공개된 질문·숨기지 않은 답변만. device_id·ip_hash 컬럼은 anon 이 읽지 못한다.

alter table beta.questions    enable row level security;
alter table beta.answers      enable row level security;
alter table beta.answer_items enable row level security;
alter table beta.items        enable row level security;
alter table beta.item_aliases enable row level security;
alter table beta.likes        enable row level security;
alter table beta.reports      enable row level security;
alter table beta.banned_words enable row level security;

-- 기본 권한을 모두 걷고 필요한 것만 준다
revoke all on all tables in schema beta from anon, authenticated;
revoke all on all functions in schema beta from public, anon, authenticated;
alter default privileges in schema beta revoke all on tables from anon, authenticated;
alter default privileges in schema beta revoke execute on functions from public, anon, authenticated;

-- 질문: 발행됐고 열린 시각이 지난 것
grant select on beta.questions to anon, authenticated;
create policy questions_public_read on beta.questions
  for select to anon, authenticated
  using (is_published and opens_at <= now());

-- 답변: 숨김·보류 아닌 것. 공개 컬럼만
grant select (id, question_id, nickname, note, like_count, created_at, updated_at, is_hidden, is_pending)
  on beta.answers to anon, authenticated;
create policy answers_public_read on beta.answers
  for select to anon, authenticated
  using (not is_hidden and not is_pending
         and exists (select 1 from beta.questions q where q.id = question_id));

-- 답변 속 항목: 보이는 답변의 것만 (answers 의 RLS 가 하위 쿼리에도 적용된다)
grant select on beta.answer_items to anon, authenticated;
create policy answer_items_public_read on beta.answer_items
  for select to anon, authenticated
  using (exists (select 1 from beta.answers a where a.id = answer_id));

-- 항목: 공개 질문의 것
grant select (id, question_id, display_name, created_at) on beta.items to anon, authenticated;
create policy items_public_read on beta.items
  for select to anon, authenticated
  using (exists (select 1 from beta.questions q where q.id = question_id));

-- item_aliases, likes, reports, banned_words: anon 권한 없음 (정책 없음 = 전부 거부)

-- 집계 뷰 (security_invoker: 위 RLS가 그대로 적용됨)
grant select on beta.item_mentions, beta.question_stats to anon, authenticated;

-- 읽기 함수: anon 허용
grant execute on function beta.normalize_item(text)                 to anon, authenticated, service_role;
grant execute on function beta.item_ranking(bigint)                 to anon, authenticated, service_role;
grant execute on function beta.get_top(bigint, int)                 to anon, authenticated, service_role;
grant execute on function beta.get_previews(bigint[], int)          to anon, authenticated, service_role;
grant execute on function beta.search_items(bigint, text)           to anon, authenticated, service_role;
grant execute on function beta.answer_item_ranks(uuid)              to anon, authenticated, service_role;

-- 쓰기 함수: 서버(service_role) 전용
grant execute on function beta.contains_banned(text)                                 to service_role;
grant execute on function beta.submit_answer(bigint, uuid, text, text, text[], text) to service_role;
grant execute on function beta.delete_answer(uuid, uuid)                             to service_role;
grant execute on function beta.toggle_like(uuid, uuid)                               to service_role;
grant execute on function beta.report_answer(uuid, uuid, text)                       to service_role;
grant execute on function beta.merge_items(bigint, bigint)                           to service_role;

-- service_role 은 RLS 를 우회하지만 테이블 권한은 필요하다
grant all on all tables in schema beta to service_role;
grant usage, select on all sequences in schema beta to service_role;


-- ── 운영 데이터 복사 (public → beta). public 은 읽기만 한다 ─────────────
insert into beta.questions (id, category, title, description, placeholder, item_noun, max_items, opens_at, closes_at, is_published, created_at)
  overriding system value
  select id, category::text::beta.category, title, description, placeholder, item_noun, max_items, opens_at, closes_at, is_published, created_at
  from public.questions;
insert into beta.banned_words select * from public.banned_words;
insert into beta.answers (id, question_id, device_id, nickname, note, ip_hash, is_hidden, is_pending, like_count, report_count, created_at, updated_at)
  select id, question_id, device_id, nickname, note, ip_hash, is_hidden, is_pending, like_count, report_count, created_at, updated_at
  from public.answers;
insert into beta.items (id, question_id, display_name, normalized, created_at)
  overriding system value
  select id, question_id, display_name, normalized, created_at from public.items;
insert into beta.item_aliases select question_id, normalized, item_id from public.item_aliases;
insert into beta.answer_items select answer_id, item_id, raw_text, position from public.answer_items;
insert into beta.likes select answer_id, device_id, created_at from public.likes;
insert into beta.reports (answer_id, device_id, reason, created_at) select answer_id, device_id, reason, created_at from public.reports;
select setval(pg_get_serial_sequence('beta.questions', 'id'), coalesce((select max(id) from beta.questions), 0) + 1, false);
select setval(pg_get_serial_sequence('beta.items', 'id'), coalesce((select max(id) from beta.items), 0) + 1, false);

-- v2 스키마: 기존 테이블은 그대로 두고 더한다 (docs/pickorea-v2-local-handoff.md §2).
-- 기존 데이터를 지우지 않는다. v1 코드(main 배포)가 이 스키마 위에서도 그대로 돌아가야 한다.

create extension if not exists pg_trgm with schema extensions;

-- 기기: 로그인 없는 참여 신원. 닉네임은 기기당 1개, 미설정이면 자동 이름(픽커 + 숫자 4자리)
create table beta.devices (
  device_id       uuid primary key,
  nickname        text not null default ('픽커 ' || lpad((floor(random() * 10000))::int::text, 4, '0'))
                  check (char_length(nickname) between 2 and 12),
  nickname_custom boolean not null default false,   -- 사용자가 직접 정한 이름인지
  variant         text check (variant in ('A', 'C')),  -- A/B 베타 화면 배정값 (한 번 정하면 안 바뀜)
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now()
);

-- 주제·시리즈 (운영자가 대시보드에서 입력)
create table beta.topics (
  id   bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 20)
);

create table beta.series (
  id      bigint generated always as identity primary key,
  name    text not null check (char_length(name) between 1 and 20),  -- 예: '월요 추억픽'
  weekday smallint check (weekday between 0 and 6)                   -- 0 = 일요일
);

alter table beta.questions
  add column topic_id     bigint references beta.topics on delete set null,
  add column series_id    bigint references beta.series on delete set null,
  add column qtype        text not null default 'taste' check (qtype in ('daily', 'taste', 'brand', 'season')),
  add column is_sponsored boolean not null default false,
  add column cover_url    text;  -- C안 티켓 커버. 비면 카테고리 기본 캡슐 그래픽

-- 항목: 병합된 항목은 지우지 않고 어디로 합쳐졌는지 남긴다
alter table beta.items
  add column merged_into bigint references beta.items on delete set null;
create index items_normalized_trgm_idx on beta.items using gin (normalized extensions.gin_trgm_ops);
create index item_aliases_normalized_trgm_idx on beta.item_aliases using gin (normalized extensions.gin_trgm_ops);
create index items_question_normalized_idx on beta.items (question_id, normalized) where merged_into is null;

-- 답변: nickname 은 표시용 스냅샷(devices.nickname 을 등록 때 복사), item_count 추가
alter table beta.answers
  add column item_count smallint not null default 0;
create index answers_device_created_idx on beta.answers (device_id, created_at);

-- 신고: 생성 24시간이 지난 기기의 신고만 자동 숨김에 센다
alter table beta.reports
  add column device_age_ok boolean not null default true;

-- 병합 검토 목록: 새 항목이 생길 때 비슷한 항목을 자동으로 쌓는다.
-- 운영자가 대시보드에서 status 를 merged 로 바꾸면 트리거가 병합한다 (kept = 따로 둠)
create table beta.merge_candidates (
  id          bigint generated always as identity primary key,
  question_id bigint not null references beta.questions on delete cascade,
  item_a      bigint not null references beta.items on delete cascade,  -- 보통 새로 생긴 항목
  item_b      bigint not null references beta.items on delete cascade,  -- 비슷한 기존 항목
  similarity  real not null,
  status      text not null default 'pending' check (status in ('pending', 'merged', 'kept')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  check (item_a <> item_b)
);
create unique index merge_candidates_pair_idx
  on beta.merge_candidates (least(item_a, item_b), greatest(item_a, item_b));
create index merge_candidates_pending_idx on beta.merge_candidates (question_id, created_at) where status = 'pending';

-- v2 함수: 표기 통일 개정, 병합·병합 검토, 답변 등록(자동 닉네임·도배 제한·유사 항목 적재),
-- 신고(기기 나이), 자동완성(유사도), 겹침, 결과(의외의 선택), 보관함, 기기 등록·닉네임.

-- 1. 정리값(norm_key): NFC → 앞뒤 공백 제거 → 전각(U+FF01–FF5E) → 반각 → 영문 소문자
--    → 공백·특수문자(· - ( ) [ ]) 제거. src/lib/normalize.ts 와 같은 규칙.
create or replace function beta.normalize_item(t text)
returns text language sql immutable parallel safe as $$
  select regexp_replace(
    lower(translate(btrim(normalize(coalesce(t, ''), NFC)),
      '！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［＼］＾＿｀ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝～',
      '!"#$%&''()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\]^_`abcdefghijklmnopqrstuvwxyz{|}~')),
    '[[:space:] 　·・‧()\-\[\]]+', '', 'g')
$$;

-- 2. 병합: 병합된 항목은 지우지 않고 merged_into 를 남긴다. 원문 raw_text 는 그대로.
--    대시보드에서: select merge_items(12, 3);  또는 merge_candidates.status = 'merged'
create or replace function beta.item_root(p_item_id bigint)
returns bigint language sql stable as $$
  with recursive r(id, next, depth) as (
    select id, merged_into, 0 from beta.items where id = p_item_id
    union all
    select i.id, i.merged_into, r.depth + 1 from beta.items i join r on i.id = r.next where r.depth < 20
  )
  select id from r where next is null limit 1
$$;

create or replace function beta.merge_items(p_from bigint, p_into bigint)
returns void language plpgsql security definer set search_path = beta as $$
declare
  v_from bigint := item_root(p_from);
  v_into bigint := item_root(p_into);
begin
  if v_from is null or v_into is null or v_from = v_into then return; end if;
  if (select question_id from items where id = v_from) is distinct from
     (select question_id from items where id = v_into) then
    raise exception 'different_questions';
  end if;
  -- 두 항목을 모두 가진 답변은 from 쪽을 지운다 (한 답변 안 중복 1회)
  delete from answer_items af
  where af.item_id = v_from
    and exists (select 1 from answer_items ai where ai.answer_id = af.answer_id and ai.item_id = v_into);
  update answer_items set item_id = v_into where item_id = v_from;
  update item_aliases set item_id = v_into where item_id = v_from;
  update items set merged_into = v_into where id = v_from or merged_into = v_from;
  -- 항목 수가 줄어든 답변의 item_count 를 다시 센다
  update answers a set item_count = (select count(*) from answer_items x where x.answer_id = a.id)
  where a.question_id = (select question_id from items where id = v_into)
    and a.item_count <> (select count(*) from answer_items x where x.answer_id = a.id);
end $$;

-- 병합 검토 승인: status 를 merged 로 바꾸면 언급이 적은 쪽을 많은 쪽으로 합친다 (같으면 먼저 생긴 쪽이 남음)
create or replace function beta.merge_candidates_decide()
returns trigger language plpgsql security definer set search_path = beta as $$
declare
  v_a bigint := item_root(new.item_a);
  v_b bigint := item_root(new.item_b);
  v_ma int; v_mb int;
begin
  if new.status = old.status then return new; end if;
  new.decided_at := case when new.status = 'pending' then null else now() end;
  if new.status = 'merged' and v_a <> v_b then
    select count(*) into v_ma from answer_items where item_id = v_a;
    select count(*) into v_mb from answer_items where item_id = v_b;
    if v_ma > v_mb or (v_ma = v_mb and v_a < v_b) then
      perform merge_items(v_b, v_a);
    else
      perform merge_items(v_a, v_b);
    end if;
  end if;
  return new;
end $$;

create trigger merge_candidates_decide
  before update of status on beta.merge_candidates
  for each row execute function beta.merge_candidates_decide();

-- 새 항목과 비슷한(유사도 0.45 이상) 같은 질문의 항목을 최대 3개 검토 목록에 쌓는다
create or replace function beta.queue_merge_candidates(p_item_id bigint)
returns void language plpgsql security definer set search_path = beta, extensions as $$
declare v_item items;
begin
  select * into v_item from items where id = p_item_id;
  if not found or char_length(v_item.normalized) < 2 then return; end if;
  insert into merge_candidates (question_id, item_a, item_b, similarity)
  select v_item.question_id, v_item.id, i.id, similarity(i.normalized, v_item.normalized)
  from items i
  where i.question_id = v_item.question_id
    and i.id <> v_item.id
    and i.merged_into is null
    and similarity(i.normalized, v_item.normalized) >= 0.45
  order by similarity(i.normalized, v_item.normalized) desc, i.id
  limit 3
  on conflict do nothing;
end $$;

-- 3. 기기 등록: 첫 방문(proxy)과 모든 쓰기에서 부른다. variant 는 처음 한 번만 저장
create or replace function beta.register_device(p_device_id uuid, p_variant text default null)
returns beta.devices
language plpgsql security definer set search_path = beta as $$
declare v devices;
begin
  if p_variant is not null and p_variant not in ('A', 'C') then p_variant := null; end if;
  insert into devices (device_id, variant) values (p_device_id, p_variant)
  on conflict (device_id) do update
    set last_seen_at = now(),
        variant = coalesce(devices.variant, excluded.variant)
  returning * into v;
  return v;
end $$;

-- 닉네임 변경: 기기 이름과 이 기기의 답변 스냅샷을 함께 바꾼다
create or replace function beta.set_nickname(p_device_id uuid, p_nickname text)
returns text language plpgsql security definer set search_path = beta as $$
begin
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 2 and 12 then raise exception 'invalid_nickname'; end if;
  if contains_banned(p_nickname) then raise exception 'banned_content'; end if;
  perform register_device(p_device_id);
  update devices set nickname = p_nickname, nickname_custom = true where device_id = p_device_id;
  update answers set nickname = p_nickname where device_id = p_device_id;
  return p_nickname;
end $$;

-- 4. 답변 등록·수정 (서버 전용: service_role)
--    v2: p_nickname 은 선택(없으면 기기 이름), 기기당 하루 30개·IP 해시당 하루 20개 초과 시 보류,
--    IP 해시 7일 후 삭제, 정리값이 같은 기존 항목에 연결, 새 항목이면 병합 검토 적재.
--    v1 코드가 부르는 6개 인자 호출도 그대로 동작한다.
drop function if exists beta.submit_answer(bigint, uuid, text, text, text[], text);
create or replace function beta.submit_answer(
  p_question_id bigint,
  p_device_id   uuid,
  p_ip_hash     text,
  p_nickname    text,
  p_items       text[],
  p_note        text,
  p_variant     text default null
) returns jsonb
language plpgsql security definer set search_path = beta, extensions as $$
declare
  q          beta.questions;
  v_device   beta.devices;
  v_answer   beta.answers;
  v_is_edit  boolean := false;
  v_pending  boolean := false;
  v_items    text[];
  v_raw      text;
  v_norm     text;
  v_seen     text[] := '{}';
  v_item_id  bigint;
  v_new_ids  bigint[] := '{}';
  v_pos      int := 0;
  v_answer_id uuid;
  v_nickname text;
begin
  select * into q from questions where id = p_question_id and is_published;
  if not found then raise exception 'question_not_found'; end if;
  if now() < q.opens_at or now() >= q.closes_at then raise exception 'question_closed'; end if;

  p_nickname := nullif(btrim(coalesce(p_nickname, '')), '');
  p_note := nullif(btrim(coalesce(p_note, '')), '');
  if p_nickname is not null and char_length(p_nickname) not between 2 and 12 then raise exception 'invalid_nickname'; end if;
  if p_note is not null and char_length(p_note) > 60 then raise exception 'note_too_long'; end if;

  select array_agg(btrim(x) order by ord) into v_items
  from unnest(coalesce(p_items, '{}')) with ordinality as t(x, ord)
  where btrim(x) <> '';
  if v_items is null or cardinality(v_items) > q.max_items then raise exception 'invalid_items'; end if;

  if contains_banned(p_nickname) or contains_banned(p_note) then raise exception 'banned_content'; end if;
  foreach v_raw in array v_items loop
    if char_length(v_raw) > 40 then raise exception 'item_too_long'; end if;
    if contains_banned(v_raw) then raise exception 'banned_content'; end if;
  end loop;

  -- 기기: 없으면 만들고(자동 이름), v1 처럼 닉네임을 직접 보냈고 아직 자동 이름이면 그 이름으로
  v_device := register_device(p_device_id, p_variant);
  if p_nickname is not null and not v_device.nickname_custom then
    update devices set nickname = p_nickname, nickname_custom = true
    where device_id = p_device_id returning * into v_device;
  end if;
  v_nickname := coalesce(p_nickname, v_device.nickname);

  -- IP 해시는 7일 후 지운다 (pg_cron 없이 등록 때마다 정리)
  update answers set ip_hash = null
  where ip_hash is not null and created_at < now() - interval '7 days';

  select * into v_answer from answers
  where question_id = q.id and device_id = p_device_id
  for update;

  if found then
    v_is_edit := true;
    v_answer_id := v_answer.id;
    update answers set nickname = v_nickname, note = p_note, updated_at = now()
    where id = v_answer_id;
    delete from answer_items where answer_id = v_answer_id;
  else
    if (select count(*) from answers
        where device_id = p_device_id and created_at > now() - interval '1 day') >= 30
       or (p_ip_hash is not null and (
        select count(*) from answers
        where ip_hash = p_ip_hash and created_at > now() - interval '1 day') >= 20) then
      v_pending := true;
    end if;
    insert into answers (question_id, device_id, nickname, note, ip_hash, is_pending)
    values (q.id, p_device_id, v_nickname, p_note, p_ip_hash, v_pending)
    returning id into v_answer_id;
  end if;

  foreach v_raw in array v_items loop
    v_norm := normalize_item(v_raw);
    continue when v_norm = '' or v_norm = any (v_seen);
    v_seen := v_seen || v_norm;

    -- 같은 항목이 동시에 처음 들어오는 경우를 막는 잠금
    perform pg_advisory_xact_lock(hashtextextended(q.id::text || ':' || v_norm, 0));
    -- ① 별칭 ② 같은 정리값의 항목 ③ 새 항목
    select item_root(item_id) into v_item_id from item_aliases
    where question_id = q.id and normalized = v_norm;
    if v_item_id is null then
      select id into v_item_id from items
      where question_id = q.id and normalized = v_norm and merged_into is null
      order by id limit 1;
      if v_item_id is null then
        insert into items (question_id, display_name, normalized)
        values (q.id, v_raw, v_norm) returning id into v_item_id;
        v_new_ids := v_new_ids || v_item_id;
      end if;
      insert into item_aliases (question_id, normalized, item_id) values (q.id, v_norm, v_item_id)
      on conflict do nothing;
    end if;

    v_pos := v_pos + 1;
    insert into answer_items (answer_id, item_id, raw_text, position)
    values (v_answer_id, v_item_id, v_raw, v_pos)
    on conflict (answer_id, item_id) do nothing;  -- 다른 정리값이 같은 항목(별칭)에 연결된 경우
    v_item_id := null;
  end loop;

  if v_pos = 0 then raise exception 'invalid_items'; end if;
  update answers set item_count = (select count(*) from answer_items where answer_id = v_answer_id)
  where id = v_answer_id;

  foreach v_item_id in array v_new_ids loop
    perform queue_merge_candidates(v_item_id);
  end loop;

  return jsonb_build_object('answer_id', v_answer_id, 'is_edit', v_is_edit,
                            'pending', coalesce(v_answer.is_pending, v_pending),
                            'nickname', v_nickname, 'nickname_custom', v_device.nickname_custom);
end $$;

-- 5. 신고: 기기당 1회(PK). 생성 24시간이 지난 기기의 신고만 세서 3건이면 자동 숨김
create or replace function beta.report_answer(p_answer_id uuid, p_device_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = beta as $$
declare v_device devices; v_count int; v_hidden boolean; v_ok_count int;
begin
  if not exists (select 1 from answers where id = p_answer_id) then
    raise exception 'answer_not_found';
  end if;
  v_device := register_device(p_device_id);
  insert into reports (answer_id, device_id, reason, device_age_ok)
  values (p_answer_id, p_device_id, nullif(btrim(coalesce(p_reason, '')), ''),
          v_device.created_at <= now() - interval '24 hours')
  on conflict do nothing;
  if found then
    select count(*) into v_ok_count from reports where answer_id = p_answer_id and device_age_ok;
    update answers set report_count = report_count + 1,
                       is_hidden = is_hidden or v_ok_count >= 3
    where id = p_answer_id
    returning report_count, is_hidden into v_count, v_hidden;
  else
    select report_count, is_hidden into v_count, v_hidden from answers where id = p_answer_id;
  end if;
  return jsonb_build_object('report_count', v_count, 'hidden', v_hidden);
end $$;

-- 6. 자동완성: 1글자부터. 접두어 일치 → 부분 일치 → 유사도(0.3 이상) 순으로 후보를 모아
--    접두어 우선, 언급 수 순 5개. 별칭(다른 표기)으로도 찾는다. 공개 답변에 언급된 항목만.
drop function if exists beta.search_items(bigint, text);
create or replace function beta.search_items(p_question_id bigint, p_query text)
returns table (item_id bigint, display_name text, mentions int, is_prefix boolean, similarity real)
language sql stable security definer set search_path = beta, extensions as $$
  with q as (select beta.normalize_item(p_query) as v),
  cand as (
    select a.item_id,
           bool_or(a.normalized like q.v || '%') as is_prefix,
           bool_or(strpos(a.normalized, q.v) > 0) as is_contains,
           max(similarity(a.normalized, q.v)) as sim
    from beta.item_aliases a, q
    where a.question_id = p_question_id
      and char_length(q.v) >= 1
      and (strpos(a.normalized, q.v) > 0 or (char_length(q.v) >= 2 and a.normalized % q.v))
    group by a.item_id
  )
  select m.item_id, m.display_name, m.mentions, c.is_prefix, c.sim
  from cand c
  join beta.item_mentions m on m.item_id = beta.item_root(c.item_id)
  join beta.questions qq on qq.id = m.question_id and qq.is_published and qq.opens_at <= now()
  where m.question_id = p_question_id
  order by c.is_prefix desc, c.is_contains desc, m.mentions desc, c.sim desc, m.first_mentioned_at asc
  limit 5
$$;

-- 유사 항목 안내(A-05): 정리값이 같은 항목이 없고, 유사도 0.6 이상인 항목이 있으면 그 하나
create or replace function beta.find_similar_item(p_question_id bigint, p_text text)
returns table (item_id bigint, display_name text, mentions int, similarity real)
language sql stable security definer set search_path = beta, extensions as $$
  with q as (select beta.normalize_item(p_text) as v)
  select m.item_id, m.display_name, m.mentions, similarity(i.normalized, q.v)
  from beta.items i
  join beta.item_mentions m on m.item_id = i.id
  join beta.questions qq on qq.id = i.question_id and qq.is_published and qq.opens_at <= now(), q
  where i.question_id = p_question_id
    and i.merged_into is null
    and char_length(q.v) >= 2
    and not exists (select 1 from beta.item_aliases a
                    where a.question_id = p_question_id and a.normalized = q.v)
    and similarity(i.normalized, q.v) >= 0.6
  order by similarity(i.normalized, q.v) desc, m.mentions desc
  limit 1
$$;

-- 7. 취향 비교(C-01): 나와 1개 이상 겹친 답변 수 + 가장 많이 겹친 답 3개
--    겹침 = 두 답변이 공통으로 가진 표준 항목 개수. 숨김·보류 답변과 같은 기기 답변은 제외
create or replace function beta.my_matches(p_answer_id uuid, p_limit int default 3)
returns table (answer_id uuid, nickname text, overlap int, matched_total int)
language sql stable security definer set search_path = beta as $$
  with o as (
    select b.answer_id, count(*)::int as overlap
    from answer_items a
    join answer_items b on b.item_id = a.item_id and b.answer_id <> a.answer_id
    join answers me  on me.id = a.answer_id
    join answers ans on ans.id = b.answer_id
    where a.answer_id = p_answer_id
      and not me.is_hidden
      and not ans.is_hidden and not ans.is_pending
      and ans.device_id <> me.device_id
    group by b.answer_id
  )
  select o.answer_id, ans.nickname, o.overlap, (count(*) over ())::int
  from o join answers ans on ans.id = o.answer_id
  order by o.overlap desc, ans.like_count desc, ans.created_at desc
  limit least(greatest(p_limit, 0), 10)
$$;

-- 8. 결과 탭: 의외의 선택 = 언급 1~2명 항목 중 금칙어·신고 없는 것, 하루 단위(한국 날짜) 무작위
create or replace function beta.get_surprises(p_question_id bigint, p_limit int default 4)
returns table (item_id bigint, display_name text, mentions int)
language sql stable security definer set search_path = beta as $$
  select m.item_id, m.display_name, m.mentions
  from item_mentions m
  join questions qq on qq.id = m.question_id and qq.is_published and qq.opens_at <= now()
  where m.question_id = p_question_id
    and m.mentions between 1 and 2
    and not contains_banned(m.display_name)
    and not exists (
      select 1 from answer_items ai join answers a on a.id = ai.answer_id
      where ai.item_id = m.item_id and a.report_count > 0)
    and m.item_id not in (select t.item_id from get_top(p_question_id, 10) t)
  order by md5(m.item_id::text || ':' || ((now() at time zone 'Asia/Seoul')::date)::text)
  limit least(greatest(p_limit, 1), 20)
$$;

-- 9. 보관함(P-01): 참여 질문 수 · 적은 항목 수 · 겹친 취향(내 항목 중 언급 2명 이상) 수
create or replace function beta.vault_stats(p_device_id uuid)
returns jsonb language sql stable security definer set search_path = beta as $$
  select jsonb_build_object(
    'questions', (select count(*) from answers where device_id = p_device_id),
    'items',     (select count(*) from answer_items ai join answers a on a.id = ai.answer_id
                  where a.device_id = p_device_id),
    'shared',    (select count(*) from answer_items ai
                  join answers a on a.id = ai.answer_id
                  join item_mentions m on m.item_id = ai.item_id
                  where a.device_id = p_device_id and m.mentions >= 2)
  )
$$;

-- 10. 홈 '지금 인기': 최근 n시간 답변 수 (숨김·보류 제외)
create or replace function beta.recent_answer_counts(p_hours int default 48)
returns table (question_id bigint, recent int)
language sql stable security definer set search_path = beta as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where not a.is_hidden and not a.is_pending
    and a.created_at > now() - make_interval(hours => least(greatest(p_hours, 1), 24 * 30))
  group by a.question_id
$$;

-- v2 기존 데이터 이관 (handoff §2 "기존 데이터 이관"). 지우는 데이터 없음:
-- 병합된 항목 행은 merged_into 로 남고, 답변 원문(raw_text)은 그대로다.

-- 1. 모든 항목에 새 정리값 다시 적용 + 답변 원문의 새 정리값을 별칭으로 추가
update beta.items set normalized = beta.normalize_item(display_name)
where normalized is distinct from beta.normalize_item(display_name);

insert into beta.item_aliases (question_id, normalized, item_id)
select distinct on (i.question_id, beta.normalize_item(ai.raw_text))
       i.question_id, beta.normalize_item(ai.raw_text), ai.item_id
from beta.answer_items ai join beta.items i on i.id = ai.item_id
where beta.normalize_item(ai.raw_text) <> ''
order by i.question_id, beta.normalize_item(ai.raw_text), ai.item_id
on conflict do nothing;

insert into beta.item_aliases (question_id, normalized, item_id)
select question_id, normalized, id from beta.items where normalized <> ''
on conflict do nothing;

-- 2. 새 정리값이 같아진 항목 자동 병합 (언급이 가장 많은 항목으로, 같으면 먼저 생긴 항목으로)
do $$
declare r record;
begin
  for r in
    with c as (
      select i.id, i.question_id, i.normalized,
             (select count(*) from beta.answer_items ai where ai.item_id = i.id) as n
      from beta.items i where i.merged_into is null and i.normalized <> ''
    ), ranked as (
      select c.*, first_value(id) over (partition by question_id, normalized order by n desc, id) as keep_id
      from c
    )
    select id, keep_id from ranked where id <> keep_id
  loop
    perform beta.merge_items(r.id, r.keep_id);
  end loop;
end $$;

-- 3. 답변별 항목 수
update beta.answers a set item_count = s.n
from (select answer_id, count(*)::smallint as n from beta.answer_items group by answer_id) s
where s.answer_id = a.id and a.item_count <> s.n;

-- 4. 유사도 0.45 이상인 같은 질문의 항목 쌍을 병합 검토 목록에 (언급이 적은 쪽이 item_a)
with c as (
  select i.id, i.question_id, i.normalized,
         (select count(*) from beta.answer_items ai where ai.item_id = i.id) as n
  from beta.items i where i.merged_into is null and char_length(i.normalized) >= 2
)
insert into beta.merge_candidates (question_id, item_a, item_b, similarity)
select a.question_id,
       case when a.n < b.n or (a.n = b.n and a.id > b.id) then a.id else b.id end,
       case when a.n < b.n or (a.n = b.n and a.id > b.id) then b.id else a.id end,
       extensions.similarity(a.normalized, b.normalized)
from c a join c b on b.question_id = a.question_id and a.id < b.id
where extensions.similarity(a.normalized, b.normalized) >= 0.45
on conflict do nothing;

-- 5. 기존 답변의 닉네임으로 devices 채우기 (가장 최근 닉네임, 생성 시각 = 첫 답변)
insert into beta.devices (device_id, nickname, nickname_custom, created_at, last_seen_at)
select d.device_id, d.nickname, true, s.first_at, s.last_at
from (select distinct on (device_id) device_id, nickname
      from beta.answers order by device_id, updated_at desc) d
join (select device_id, min(created_at) as first_at, max(updated_at) as last_at
      from beta.answers group by device_id) s using (device_id)
on conflict (device_id) do nothing;

-- 6. IP 해시 보관 7일로 단축
update beta.answers set ip_hash = null
where ip_hash is not null and created_at < now() - interval '7 days';

-- 7. 질문 유형 기본값 (카테고리 기준). 주제·시리즈는 운영자가 대시보드에서 입력
update beta.questions set qtype = case category
  when 'shop' then 'brand' when 'daily' then 'daily' else 'taste' end
where qtype = 'taste';

-- v2 보안: 새 테이블 RLS, 컬럼 권한, 함수 권한.
-- anon 은 devices·merge_candidates 를 읽지 못한다. topics·series 는 공개.

alter table beta.devices          enable row level security;
alter table beta.topics           enable row level security;
alter table beta.series           enable row level security;
alter table beta.merge_candidates enable row level security;

grant select on beta.topics, beta.series to anon, authenticated;
create policy topics_public_read on beta.topics for select to anon, authenticated using (true);
create policy series_public_read on beta.series for select to anon, authenticated using (true);

-- answers: 공개 컬럼에 item_count 추가 (device_id, ip_hash, report_count 는 여전히 비공개)
grant select (item_count) on beta.answers to anon, authenticated;
-- items: merged_into 공개 (표시명과 같은 수준). normalized 는 비공개 유지
grant select (merged_into) on beta.items to anon, authenticated;

-- 다시 만든 함수는 권한이 초기화되므로 다시 준다
revoke all on function beta.submit_answer(bigint, uuid, text, text, text[], text, text) from public, anon, authenticated;
revoke all on function beta.search_items(bigint, text) from public, anon, authenticated;

-- 읽기 함수: anon 허용
grant execute on function beta.normalize_item(text)               to anon, authenticated, service_role;
grant execute on function beta.search_items(bigint, text)         to anon, authenticated, service_role;
grant execute on function beta.find_similar_item(bigint, text)    to anon, authenticated, service_role;
grant execute on function beta.get_surprises(bigint, int)         to anon, authenticated, service_role;
grant execute on function beta.my_matches(uuid, int)              to anon, authenticated, service_role;
grant execute on function beta.recent_answer_counts(int)          to anon, authenticated, service_role;

-- 서버(service_role) 전용
revoke all on function beta.item_root(bigint)                       from public, anon, authenticated;
revoke all on function beta.merge_items(bigint, bigint)             from public, anon, authenticated;
revoke all on function beta.merge_candidates_decide()               from public, anon, authenticated;
revoke all on function beta.queue_merge_candidates(bigint)          from public, anon, authenticated;
revoke all on function beta.register_device(uuid, text)             from public, anon, authenticated;
revoke all on function beta.set_nickname(uuid, text)                from public, anon, authenticated;
revoke all on function beta.report_answer(uuid, uuid, text)         from public, anon, authenticated;
revoke all on function beta.vault_stats(uuid)                       from public, anon, authenticated;
revoke all on function beta.find_similar_item(bigint, text)         from public;
revoke all on function beta.get_surprises(bigint, int)              from public;
revoke all on function beta.my_matches(uuid, int)                   from public;
revoke all on function beta.recent_answer_counts(int)               from public;

grant execute on function beta.item_root(bigint)                                           to service_role;
grant execute on function beta.merge_items(bigint, bigint)                                 to service_role;
grant execute on function beta.queue_merge_candidates(bigint)                              to service_role;
grant execute on function beta.register_device(uuid, text)                                 to service_role;
grant execute on function beta.set_nickname(uuid, text)                                    to service_role;
grant execute on function beta.submit_answer(bigint, uuid, text, text, text[], text, text) to service_role;
grant execute on function beta.report_answer(uuid, uuid, text)                             to service_role;
grant execute on function beta.vault_stats(uuid)                                           to service_role;

grant all on beta.devices, beta.topics, beta.series, beta.merge_candidates to service_role;
grant usage, select on all sequences in schema beta to service_role;


-- 주제·시리즈 예시 (대시보드에서 바꿔도 됨)
insert into beta.topics (slug, name) values ('music', '음악'), ('food', '음식'), ('travel', '여행'), ('routine', '일상 루틴'), ('items', '살림템');
insert into beta.series (name, weekday) values ('월요 추억픽', 1), ('수요 맛픽', 3), ('금요 소비픽', 5);

-- v2.3: 오늘의 질문 지정, 질문–주제 다대다, 실시간 참여 줄, 오늘 답변 수, 많이 찾는 키워드.
-- 모두 추가만 한다 (기존 테이블·함수는 그대로).

-- 오늘의 질문: 운영자가 날짜를 넣으면 그날(한국 시간) 캐러셀 첫 장이 된다. 없으면 가장 최근에 열린 질문
alter table beta.questions add column if not exists featured_on date;
create index if not exists questions_featured_idx on beta.questions (featured_on) where featured_on is not null;

-- 24시간·48시간·오늘 답변 수
create index if not exists answers_question_created_idx on beta.answers (question_id, created_at);

-- 질문–주제 다대다 (질문당 1~3개). questions.topic_id 는 대표 주제로 남긴다
create table if not exists beta.question_topics (
  question_id bigint not null references beta.questions on delete cascade,
  topic_id    bigint not null references beta.topics on delete cascade,
  primary key (question_id, topic_id)
);
create index if not exists question_topics_topic_idx on beta.question_topics (topic_id);
insert into beta.question_topics (question_id, topic_id)
  select id, topic_id from beta.questions where topic_id is not null
  on conflict do nothing;

alter table beta.question_topics enable row level security;
grant select on beta.question_topics to anon, authenticated;
grant all on beta.question_topics to service_role;
drop policy if exists question_topics_public_read on beta.question_topics;
create policy question_topics_public_read on beta.question_topics for select to anon, authenticated using (true);

-- 한국 시간 오늘 0시
create or replace function beta.kst_today_start()
returns timestamptz
language sql stable set search_path = beta as $$
  select (date_trunc('day', now() at time zone 'Asia/Seoul')) at time zone 'Asia/Seoul'
$$;

-- 실시간 참여 줄: 최근 1시간 안에 답한 기기 수 + 오늘 답변 수 (기기 id 는 내보내지 않는다)
create or replace function beta.live_stats()
returns table (active_1h int, answers_today int)
language sql stable security definer set search_path = beta as $$
  select
    (select count(distinct device_id)::int from answers
      where created_at > now() - interval '1 hour' and not is_hidden),
    (select count(*)::int from answers
      where created_at >= kst_today_start() and not is_hidden and not is_pending)
$$;

-- 지금 인기의 "+n 오늘": 질문별 오늘(한국 시간) 답변 수
create or replace function beta.today_answer_counts()
returns table (question_id bigint, today int)
language sql stable security definer set search_path = beta as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where not a.is_hidden and not a.is_pending and a.created_at >= kst_today_start()
  group by a.question_id
$$;

-- 많이 찾는 키워드: 공개 질문이 있는 주제를 최근 7일 그 주제 질문의 답변 수 순으로
create or replace function beta.topic_trends(p_limit int default 10)
returns table (topic_id bigint, slug text, name text, answers_7d int)
language sql stable security definer set search_path = beta as $$
  select t.id, t.slug, t.name,
         coalesce((select count(*)::int from answers a
                    join question_topics qt2 on qt2.question_id = a.question_id and qt2.topic_id = t.id
                   where a.created_at > now() - interval '7 days' and not a.is_hidden and not a.is_pending), 0)
  from topics t
  where exists (select 1 from question_topics qt join questions q on q.id = qt.question_id
                 where qt.topic_id = t.id and q.is_published and q.opens_at <= now())
  order by 4 desc, t.name
  limit least(greatest(p_limit, 1), 30)
$$;

revoke all on function beta.live_stats() from public;
revoke all on function beta.today_answer_counts() from public;
revoke all on function beta.topic_trends(int) from public;
grant execute on function beta.kst_today_start()   to anon, authenticated, service_role;
grant execute on function beta.live_stats()        to anon, authenticated, service_role;
grant execute on function beta.today_answer_counts() to anon, authenticated, service_role;
grant execute on function beta.topic_trends(int)   to anon, authenticated, service_role;


-- v2.3 주제 태그 (많이 찾는 키워드). 이미 있는 주제는 이름만 맞춘다
insert into beta.topics (slug, name) values ('music', '음악') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('food', '음식') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('travel', '여행') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('routine', '일상루틴') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('items', '생활꿀템') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('buy', '내돈내산') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('late-night', '야식') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('rainy', '비오는날') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('drama', '다시보고싶은드라마') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('cvs', '편의점') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('stress', '스트레스해소') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('karaoke', '노래방') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('book', '책추천') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('school', '학창시절') on conflict (slug) do update set name = excluded.name;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'music' and qq.title in ('나의 인생 플레이리스트는?', '학창 시절 가장 많이 들은 노래는?', '노래방 18번은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'food' and qq.title in ('비 오는 날 무조건 생각나는 음식은?', '해장할 때 먹는 음식은?', '여름에 꼭 먹는 것은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'travel' and qq.title in ('다시 가고 싶은 국내 여행지는?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'routine' and qq.title in ('쉬는 날 꼭 하는 일은?', '출근길에 꼭 하는 일은?', '잠 안 올 때 하는 일은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'items' and qq.title in ('내돈내산 후회 없는 생활 꿀템은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'buy' and qq.title in ('내돈내산 후회 없는 생활 꿀템은?', '자꾸 재구매하는 화장품은?', '선물로 받고 싶은 것은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'late-night' and qq.title in ('야식으로 제일 자주 먹는 것은?', '최애 라면은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'rainy' and qq.title in ('비 오는 날 무조건 생각나는 음식은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'drama' and qq.title in ('여러 번 다시 본 드라마는?', '인생 영화는?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'cvs' and qq.title in ('편의점에서 꼭 사는 것은?', '최애 라면은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'stress' and qq.title in ('스트레스 받을 때 하는 일은?', '잠 안 올 때 하는 일은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'karaoke' and qq.title in ('노래방 18번은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'book' and qq.title in ('추천하고 싶은 책은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'school' and qq.title in ('학창 시절 가장 많이 들은 노래는?')
  on conflict do nothing;
-- 대표 주제(questions.topic_id)가 비어 있으면 첫 주제로
update beta.questions qq set topic_id = (select min(topic_id) from beta.question_topics qt where qt.question_id = qq.id)
  where qq.topic_id is null;

-- v2.3+ 표기 가이드
-- 1) 한글 오타·맞춤법 변형(떡뽁이·자장면·김치찌게)도 "혹시 ○○인가요?" 안내와 병합 검토 목록에 오르게:
--    글자 단위 유사도(pg_trgm)는 한글 한 글자 차이를 크게 보므로, 자모로 풀어 편집 거리를 함께 본다.
--    숫자가 다르면(시즌1/시즌2) 비슷하다고 보지 않는다. 안내는 추천일 뿐이고 [그대로 두기]면 쓴 대로 등록된다.
-- 2) 순위에 보이는 표시 이름 = 가장 많이 쓰인 표기 (같으면 먼저 쓴 표기). 운영자가 display_locked 를 켜면 고정.
-- 기존 함수의 이름·인자·반환 열은 그대로 둔다 (운영 중인 코드가 그대로 부른다).

-- 편집 거리 (확장 없이). 길이 차이가 p_max 보다 크면 바로 p_max + 1
create or replace function beta.edit_distance(a text, b text, p_max int)
returns int
language plpgsql immutable set search_path = beta as $$
declare
  la int := char_length(a);
  lb int := char_length(b);
  prev int[];
  cur  int[];
  best int;
begin
  if abs(la - lb) > p_max then return p_max + 1; end if;
  if la = 0 then return lb; end if;
  if lb = 0 then return la; end if;
  prev := array(select generate_series(0, lb));
  for i in 1..la loop
    cur := array[i];
    best := i;
    for j in 1..lb loop
      cur := cur || least(prev[j + 1] + 1, cur[j] + 1, prev[j] + case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end);
      best := least(best, cur[j + 1]);
    end loop;
    if best > p_max then return p_max + 1; end if;
    prev := cur;
  end loop;
  return prev[lb + 1];
end $$;

-- 한글 음절을 자모로: "떡볶이" → "ㄸㅓㄱㅂㅗㄲㅇㅣ". 한글이 아니면 그대로
create or replace function beta.hangul_jamo(t text)
returns text
language plpgsql immutable set search_path = beta as $$
declare
  cho  text[] := array['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  jung text[] := array['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  jong text[] := array['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  res text := '';
  ch  text;
  c   int;
begin
  if t is null then return null; end if;
  for i in 1..char_length(t) loop
    ch := substr(t, i, 1);
    c := ascii(ch);
    if c between 44032 and 55203 then
      c := c - 44032;
      res := res || cho[c / 588 + 1] || jung[(c % 588) / 28 + 1] || jong[c % 28 + 1];
    else
      res := res || ch;
    end if;
  end loop;
  return res;
end $$;

-- 두 정리값이 얼마나 비슷한지 (0~1). 글자 유사도와 자모 편집 거리 중 큰 값.
-- 자모 경로: 자모 6개 이상, 숫자가 같고, 편집 거리 1 (자모 8개 이상이면 2)까지만 인정
create or replace function beta.item_closeness(a text, b text)
returns real
language sql immutable set search_path = beta, extensions as $$
  select case
    when a = b then 1::real
    else greatest(
      similarity(a, b),
      case
        when least(char_length(x.ja), char_length(x.jb)) >= 6
         and regexp_replace(a, '\D', '', 'g') = regexp_replace(b, '\D', '', 'g')
         and edit_distance(x.ja, x.jb, x.lim) <= x.lim
        then (1 - edit_distance(x.ja, x.jb, x.lim)::real / greatest(char_length(x.ja), char_length(x.jb)))::real
        else 0::real
      end)
  end
  from (
    select ja, jb, case when greatest(char_length(ja), char_length(jb)) >= 8 then 2 else 1 end as lim
    from (select hangul_jamo(a) as ja, hangul_jamo(b) as jb) y
  ) x
$$;

-- 유사 항목 안내(A-05): 정리값이 같은 항목이 없고, 비슷한 항목(0.6 이상)이 있으면 그 하나
create or replace function beta.find_similar_item(p_question_id bigint, p_text text)
returns table (item_id bigint, display_name text, mentions int, similarity real)
language sql stable security definer set search_path = beta, extensions as $$
  with q as (select beta.normalize_item(p_text) as v),
  c as (
    select m.item_id, m.display_name, m.mentions, beta.item_closeness(i.normalized, q.v) as s
    from beta.items i
    join beta.item_mentions m on m.item_id = i.id
    join beta.questions qq on qq.id = i.question_id and qq.is_published and qq.opens_at <= now(), q
    where i.question_id = p_question_id
      and i.merged_into is null
      and char_length(q.v) >= 2
      and abs(char_length(i.normalized) - char_length(q.v)) <= 4
      and not exists (select 1 from beta.item_aliases a
                      where a.question_id = p_question_id and a.normalized = q.v)
  )
  select item_id, display_name, mentions, s from c
  where s >= 0.6
  order by s desc, mentions desc
  limit 1
$$;

-- 병합 검토 목록: 새 항목이 생길 때 비슷한 항목 최대 3개 (글자 유사도 0.45 이상 또는 자모 오타)
create or replace function beta.queue_merge_candidates(p_item_id bigint)
returns void language plpgsql security definer set search_path = beta, extensions as $$
declare v_item items;
begin
  select * into v_item from items where id = p_item_id;
  if not found or char_length(v_item.normalized) < 2 then return; end if;
  insert into merge_candidates (question_id, item_a, item_b, similarity)
  select v_item.question_id, v_item.id, c.id, c.s
  from (
    select i.id, item_closeness(i.normalized, v_item.normalized) as s
    from items i
    where i.question_id = v_item.question_id
      and i.id <> v_item.id
      and i.merged_into is null
  ) c
  where c.s >= 0.45
  order by c.s desc, c.id
  limit 3
  on conflict do nothing;
exception when others then
  -- 검토 목록은 부가 기능이라, 실패해도 답 등록(submit_answer)은 막지 않는다
  raise warning 'queue_merge_candidates(%) skipped: %', p_item_id, sqlerrm;
end $$;

-- 표시 이름 = 가장 많이 쓰인 표기 (공개된 답 기준, 같으면 먼저 쓴 표기)
alter table beta.items add column if not exists display_locked boolean not null default false;

create or replace function beta.refresh_display_name(p_item_id bigint)
returns void
language sql security definer set search_path = beta as $$
  update items i set display_name = s.raw
  from (
    select btrim(ai.raw_text) as raw
    from answer_items ai
    join answers a on a.id = ai.answer_id
    where ai.item_id = p_item_id and not a.is_hidden and not a.is_pending
    group by btrim(ai.raw_text)
    order by count(*) desc, min(a.created_at) asc
    limit 1
  ) s
  where i.id = p_item_id
    and not i.display_locked
    and i.display_name is distinct from s.raw
$$;

create or replace function beta.answer_items_display_trg()
returns trigger
language plpgsql security definer set search_path = beta as $$
begin
  begin
    if tg_op in ('INSERT', 'UPDATE') then
      perform refresh_display_name(new.item_id);
    end if;
    if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.item_id is distinct from new.item_id) then
      perform refresh_display_name(old.item_id);
    end if;
  exception when others then
    -- 표시 이름 맞추기는 부가 기능이라, 실패해도 답 등록·삭제·병합은 막지 않는다
    raise warning 'refresh_display_name skipped: %', sqlerrm;
  end;
  return null;
end $$;

drop trigger if exists answer_items_display on beta.answer_items;
create trigger answer_items_display
  after insert or update of item_id or delete on beta.answer_items
  for each row execute function beta.answer_items_display_trg();

-- 이미 있는 항목도 한 번 맞춘다
select beta.refresh_display_name(id) from beta.items where merged_into is null;

revoke all on function beta.refresh_display_name(bigint) from public, anon, authenticated;
revoke all on function beta.answer_items_display_trg() from public, anon, authenticated;
revoke all on function beta.find_similar_item(bigint, text) from public;
revoke all on function beta.queue_merge_candidates(bigint) from public, anon, authenticated;
grant execute on function beta.edit_distance(text, text, int) to anon, authenticated, service_role;
grant execute on function beta.hangul_jamo(text)             to anon, authenticated, service_role;
grant execute on function beta.item_closeness(text, text)    to anon, authenticated, service_role;
grant execute on function beta.find_similar_item(bigint, text) to anon, authenticated, service_role;
grant execute on function beta.queue_merge_candidates(bigint) to service_role;
grant execute on function beta.refresh_display_name(bigint)  to service_role;



-- Data API(PostgREST) 가 새 스키마를 다시 읽게
notify pgrst, 'reload schema';
commit;
