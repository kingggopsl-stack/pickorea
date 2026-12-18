-- Pickorea 운영(pickorea-prod) 첫 설치 (자동 생성: node supabase/prod/build.mjs). 직접 고치지 말고 migrations/ 를 고친다.
-- 새 프로젝트의 SQL Editor 에서 한 번에 실행. 가짜 데이터는 들어 있지 않다 (seed_fake.sql 제외).
-- 들어 있는 것: 20261203000001_schema.sql, 20261203000002_functions.sql, 20261203000003_security.sql, 20261206000001_v2_schema.sql, 20261206000002_v2_functions.sql, 20261206000003_v2_backfill.sql, 20261206000004_v2_security.sql, 20261207000001_v23.sql, 20261207000002_similar_display.sql, 20261217000001_v3.sql, 20261217000002_pick_images.sql, 20261218000001_moderation.sql, seed_base.sql
begin;
do $$ begin
  if to_regclass('public.questions') is not null then
    raise exception '이미 설치된 프로젝트예요. 빈 새 프로젝트에서만 실행하세요';
  end if;
end $$;

-- ════════ 20261203000001_schema.sql ════════
-- Pickorea 스키마: 테이블 7개 (questions, answers, answer_items, items, item_aliases, likes, reports)
-- + 운영용 banned_words. 규칙의 근거는 docs/spec.md Part 1 §6.

create extension if not exists pgcrypto;

create type public.category as enum ('memory', 'food', 'daily', 'shop', 'hobby');

-- 질문: 운영자만 발행 (Supabase 대시보드)
create table public.questions (
  id           bigint generated always as identity primary key,
  category     public.category not null,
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
create index questions_open_idx on public.questions (opens_at desc) where is_published;

-- 답변: 한 기기당 한 질문에 1개
create table public.answers (
  id           uuid primary key default gen_random_uuid(),
  question_id  bigint not null references public.questions on delete cascade,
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
create index answers_question_created_idx on public.answers (question_id, created_at desc);
create index answers_device_idx on public.answers (device_id);
create index answers_ip_hash_idx on public.answers (ip_hash, created_at) where ip_hash is not null;

-- 항목: 질문별로 따로 관리. 표시명 = 처음 적힌 그대로
create table public.items (
  id           bigint generated always as identity primary key,
  question_id  bigint not null references public.questions on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  normalized   text not null,
  created_at   timestamptz not null default now()
);
create index items_question_idx on public.items (question_id);

-- 별칭: 정리값 → 항목. 새 항목은 자기 정리값을 별칭으로 갖는다. 병합은 merge_items()
create table public.item_aliases (
  question_id bigint not null references public.questions on delete cascade,
  normalized  text not null,
  item_id     bigint not null references public.items on delete cascade,
  primary key (question_id, normalized)
);
create index item_aliases_item_idx on public.item_aliases (item_id);

-- 답변 속 항목. 한 답변 안 같은 항목은 1번만 (primary key)
create table public.answer_items (
  answer_id uuid not null references public.answers on delete cascade,
  item_id   bigint not null references public.items on delete cascade,
  raw_text  text not null check (char_length(raw_text) between 1 and 40),  -- 사용자가 쓴 원문
  position  smallint not null,
  primary key (answer_id, item_id)
);
create index answer_items_item_idx on public.answer_items (item_id);

create table public.likes (
  answer_id  uuid not null references public.answers on delete cascade,
  device_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (answer_id, device_id)
);

create table public.reports (
  answer_id  uuid not null references public.answers on delete cascade,
  device_id  uuid not null,
  reason     text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (answer_id, device_id)
);

-- 금칙어 (운영자가 대시보드에서 추가). 공백을 뺀 글자에 포함되면 차단
create table public.banned_words (
  word text primary key check (word = lower(word) and word !~ '\s')
);

-- ════════ 20261203000002_functions.sql ════════
-- 표기 통일, 금칙어, 집계 뷰, 답변 등록·공감·신고 RPC.

-- 1. 정리값: NFC → 앞뒤 공백 제거 → 영문 소문자 → 공백·특수문자(· - ( )) 제거
--    src/lib/normalize.ts 와 같은 규칙. tests/unit/normalize.test.ts 의 표로 맞춘다.
create or replace function public.normalize_item(t text)
returns text language sql immutable parallel safe as $$
  select regexp_replace(
    lower(btrim(normalize(coalesce(t, ''), NFC))),
    '[[:space:] 　·・‧()\-]+', '', 'g')
$$;

-- 2. 금칙어·개인정보 패턴
create or replace function public.contains_banned(t text)
returns boolean language sql stable as $$
  with s as (select lower(regexp_replace(coalesce(t, ''), '[[:space:]]+', '', 'g')) as v)
  select
    -- 전화번호 (010-1234-5678, 01012345678, 02-123-4567)
    coalesce(t, '') ~ '0\d{1,2}[ .\-]?\d{3,4}[ .\-]?\d{4}'
    -- 이메일
    or coalesce(t, '') ~* '[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}'
    -- URL
    or coalesce(t, '') ~* '(https?://|www\.|[a-z0-9\-]+\.(com|net|org|kr|io|co|me|ly|gg)(/|\y))'
    or exists (select 1 from public.banned_words b, s where position(b.word in s.v) > 0)
  from s
$$;

-- 3. 집계: 항목별 언급 수 = 그 항목이 들어간 (숨김·보류 아닌) 답변 수
create or replace view public.item_mentions with (security_invoker = true) as
select i.question_id,
       i.id                  as item_id,
       i.display_name,
       count(*)::int         as mentions,
       min(a.created_at)     as first_mentioned_at
from public.items i
join public.answer_items ai on ai.item_id = i.id
join public.answers a       on a.id = ai.answer_id
where not a.is_hidden and not a.is_pending
group by i.id;

create or replace view public.question_stats with (security_invoker = true) as
select q.id as question_id,
       (select count(*)::int from public.answers a
         where a.question_id = q.id and not a.is_hidden and not a.is_pending) as answer_count
from public.questions q;

-- 순위: 언급 수 내림차순, 동률이면 먼저 언급된 항목이 위
create or replace function public.item_ranking(p_question_id bigint)
returns table (rank int, item_id bigint, display_name text, mentions int)
language sql stable as $$
  select (row_number() over (order by m.mentions desc, m.first_mentioned_at asc, m.item_id asc))::int,
         m.item_id, m.display_name, m.mentions
  from public.item_mentions m
  where m.question_id = p_question_id
$$;

-- TOP: 언급 2회 이상만. (답변 10개 미만이면 비공개 — 앱에서 answer_count 로 판단)
create or replace function public.get_top(p_question_id bigint, p_limit int default 20)
returns table (rank int, item_id bigint, display_name text, mentions int)
language sql stable as $$
  select r.rank, r.item_id, r.display_name, r.mentions
  from public.item_ranking(p_question_id) r
  where r.mentions >= 2
  order by r.rank
  limit least(greatest(p_limit, 1), 50)
$$;

-- 피드 미리보기: 질문 여러 개의 상위 항목 (TOP 규칙과 같음)
create or replace function public.get_previews(p_question_ids bigint[], p_limit int default 3)
returns table (question_id bigint, rank int, display_name text, mentions int)
language sql stable as $$
  select q.qid, t.rank, t.display_name, t.mentions
  from unnest(p_question_ids) as q(qid)
  cross join lateral public.get_top(q.qid, p_limit) t
$$;

-- 자동완성: 정리값 부분 일치, 언급 수 순 5개
create or replace function public.search_items(p_question_id bigint, p_query text)
returns table (item_id bigint, display_name text, mentions int)
language sql stable as $$
  select m.item_id, m.display_name, m.mentions
  from public.item_mentions m
  where m.question_id = p_question_id
    and char_length(public.normalize_item(p_query)) >= 1
    and public.normalize_item(m.display_name) like '%' || public.normalize_item(p_query) || '%'
  order by (public.normalize_item(m.display_name) like public.normalize_item(p_query) || '%') desc,
           m.mentions desc, m.first_mentioned_at asc
  limit 5
$$;

-- 한 답변의 항목별 현재 순위 (S4 등록 완료, S5)
create or replace function public.answer_item_ranks(p_answer_id uuid)
returns table (item_id bigint, raw_text text, display_name text, rank int, mentions int, item_position smallint)
language sql stable as $$
  select ai.item_id, ai.raw_text, i.display_name, r.rank, coalesce(r.mentions, 0), ai.position
  from public.answer_items ai
  join public.answers a on a.id = ai.answer_id
  join public.items i   on i.id = ai.item_id
  left join public.item_ranking(a.question_id) r on r.item_id = ai.item_id
  where ai.answer_id = p_answer_id
  order by ai.position
$$;

-- 4. 답변 등록·수정 (서버 전용: service_role)
--    오류는 P0001 + 메시지 코드로 던진다. 앱은 src/lib/errors.ts 에서 문구로 바꾼다.
create or replace function public.submit_answer(
  p_question_id bigint,
  p_device_id   uuid,
  p_ip_hash     text,
  p_nickname    text,
  p_items       text[],
  p_note        text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q          public.questions;
  v_answer   public.answers;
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

create or replace function public.delete_answer(p_answer_id uuid, p_device_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from answers where id = p_answer_id and device_id = p_device_id;
  return found;
end $$;

create or replace function public.toggle_like(p_answer_id uuid, p_device_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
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
create or replace function public.report_answer(p_answer_id uuid, p_device_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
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
create or replace function public.merge_items(p_from bigint, p_into bigint)
returns void language plpgsql security definer set search_path = public as $$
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

-- ════════ 20261203000003_security.sql ════════
-- 보안: 브라우저(anon)는 DB에 직접 쓰지 못한다. 쓰기는 service_role 이 부르는 RPC만.
-- 읽기는 RLS로 공개된 질문·숨기지 않은 답변만. device_id·ip_hash 컬럼은 anon 이 읽지 못한다.

alter table public.questions    enable row level security;
alter table public.answers      enable row level security;
alter table public.answer_items enable row level security;
alter table public.items        enable row level security;
alter table public.item_aliases enable row level security;
alter table public.likes        enable row level security;
alter table public.reports      enable row level security;
alter table public.banned_words enable row level security;

-- 기본 권한을 모두 걷고 필요한 것만 준다
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- 질문: 발행됐고 열린 시각이 지난 것
grant select on public.questions to anon, authenticated;
create policy questions_public_read on public.questions
  for select to anon, authenticated
  using (is_published and opens_at <= now());

-- 답변: 숨김·보류 아닌 것. 공개 컬럼만
grant select (id, question_id, nickname, note, like_count, created_at, updated_at, is_hidden, is_pending)
  on public.answers to anon, authenticated;
create policy answers_public_read on public.answers
  for select to anon, authenticated
  using (not is_hidden and not is_pending
         and exists (select 1 from public.questions q where q.id = question_id));

-- 답변 속 항목: 보이는 답변의 것만 (answers 의 RLS 가 하위 쿼리에도 적용된다)
grant select on public.answer_items to anon, authenticated;
create policy answer_items_public_read on public.answer_items
  for select to anon, authenticated
  using (exists (select 1 from public.answers a where a.id = answer_id));

-- 항목: 공개 질문의 것
grant select (id, question_id, display_name, created_at) on public.items to anon, authenticated;
create policy items_public_read on public.items
  for select to anon, authenticated
  using (exists (select 1 from public.questions q where q.id = question_id));

-- item_aliases, likes, reports, banned_words: anon 권한 없음 (정책 없음 = 전부 거부)

-- 집계 뷰 (security_invoker: 위 RLS가 그대로 적용됨)
grant select on public.item_mentions, public.question_stats to anon, authenticated;

-- 읽기 함수: anon 허용
grant execute on function public.normalize_item(text)                 to anon, authenticated, service_role;
grant execute on function public.item_ranking(bigint)                 to anon, authenticated, service_role;
grant execute on function public.get_top(bigint, int)                 to anon, authenticated, service_role;
grant execute on function public.get_previews(bigint[], int)          to anon, authenticated, service_role;
grant execute on function public.search_items(bigint, text)           to anon, authenticated, service_role;
grant execute on function public.answer_item_ranks(uuid)              to anon, authenticated, service_role;

-- 쓰기 함수: 서버(service_role) 전용
grant execute on function public.contains_banned(text)                                 to service_role;
grant execute on function public.submit_answer(bigint, uuid, text, text, text[], text) to service_role;
grant execute on function public.delete_answer(uuid, uuid)                             to service_role;
grant execute on function public.toggle_like(uuid, uuid)                               to service_role;
grant execute on function public.report_answer(uuid, uuid, text)                       to service_role;
grant execute on function public.merge_items(bigint, bigint)                           to service_role;

-- service_role 은 RLS 를 우회하지만 테이블 권한은 필요하다
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ════════ 20261206000001_v2_schema.sql ════════
-- v2 스키마: 기존 테이블은 그대로 두고 더한다 (docs/pickorea-v2-local-handoff.md §2).
-- 기존 데이터를 지우지 않는다. v1 코드(main 배포)가 이 스키마 위에서도 그대로 돌아가야 한다.

create extension if not exists pg_trgm with schema extensions;

-- 기기: 로그인 없는 참여 신원. 닉네임은 기기당 1개, 미설정이면 자동 이름(픽커 + 숫자 4자리)
create table public.devices (
  device_id       uuid primary key,
  nickname        text not null default ('픽커 ' || lpad((floor(random() * 10000))::int::text, 4, '0'))
                  check (char_length(nickname) between 2 and 12),
  nickname_custom boolean not null default false,   -- 사용자가 직접 정한 이름인지
  variant         text check (variant in ('A', 'C')),  -- A/B 베타 화면 배정값 (한 번 정하면 안 바뀜)
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now()
);

-- 주제·시리즈 (운영자가 대시보드에서 입력)
create table public.topics (
  id   bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 20)
);

create table public.series (
  id      bigint generated always as identity primary key,
  name    text not null check (char_length(name) between 1 and 20),  -- 예: '월요 추억픽'
  weekday smallint check (weekday between 0 and 6)                   -- 0 = 일요일
);

alter table public.questions
  add column topic_id     bigint references public.topics on delete set null,
  add column series_id    bigint references public.series on delete set null,
  add column qtype        text not null default 'taste' check (qtype in ('daily', 'taste', 'brand', 'season')),
  add column is_sponsored boolean not null default false,
  add column cover_url    text;  -- C안 티켓 커버. 비면 카테고리 기본 캡슐 그래픽

-- 항목: 병합된 항목은 지우지 않고 어디로 합쳐졌는지 남긴다
alter table public.items
  add column merged_into bigint references public.items on delete set null;
create index items_normalized_trgm_idx on public.items using gin (normalized extensions.gin_trgm_ops);
create index item_aliases_normalized_trgm_idx on public.item_aliases using gin (normalized extensions.gin_trgm_ops);
create index items_question_normalized_idx on public.items (question_id, normalized) where merged_into is null;

-- 답변: nickname 은 표시용 스냅샷(devices.nickname 을 등록 때 복사), item_count 추가
alter table public.answers
  add column item_count smallint not null default 0;
create index answers_device_created_idx on public.answers (device_id, created_at);

-- 신고: 생성 24시간이 지난 기기의 신고만 자동 숨김에 센다
alter table public.reports
  add column device_age_ok boolean not null default true;

-- 병합 검토 목록: 새 항목이 생길 때 비슷한 항목을 자동으로 쌓는다.
-- 운영자가 대시보드에서 status 를 merged 로 바꾸면 트리거가 병합한다 (kept = 따로 둠)
create table public.merge_candidates (
  id          bigint generated always as identity primary key,
  question_id bigint not null references public.questions on delete cascade,
  item_a      bigint not null references public.items on delete cascade,  -- 보통 새로 생긴 항목
  item_b      bigint not null references public.items on delete cascade,  -- 비슷한 기존 항목
  similarity  real not null,
  status      text not null default 'pending' check (status in ('pending', 'merged', 'kept')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  check (item_a <> item_b)
);
create unique index merge_candidates_pair_idx
  on public.merge_candidates (least(item_a, item_b), greatest(item_a, item_b));
create index merge_candidates_pending_idx on public.merge_candidates (question_id, created_at) where status = 'pending';

-- ════════ 20261206000002_v2_functions.sql ════════
-- v2 함수: 표기 통일 개정, 병합·병합 검토, 답변 등록(자동 닉네임·도배 제한·유사 항목 적재),
-- 신고(기기 나이), 자동완성(유사도), 겹침, 결과(의외의 선택), 보관함, 기기 등록·닉네임.

-- 1. 정리값(norm_key): NFC → 앞뒤 공백 제거 → 전각(U+FF01–FF5E) → 반각 → 영문 소문자
--    → 공백·특수문자(· - ( ) [ ]) 제거. src/lib/normalize.ts 와 같은 규칙.
create or replace function public.normalize_item(t text)
returns text language sql immutable parallel safe as $$
  select regexp_replace(
    lower(translate(btrim(normalize(coalesce(t, ''), NFC)),
      '！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［＼］＾＿｀ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝～',
      '!"#$%&''()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\]^_`abcdefghijklmnopqrstuvwxyz{|}~')),
    '[[:space:] 　·・‧()\-\[\]]+', '', 'g')
$$;

-- 2. 병합: 병합된 항목은 지우지 않고 merged_into 를 남긴다. 원문 raw_text 는 그대로.
--    대시보드에서: select merge_items(12, 3);  또는 merge_candidates.status = 'merged'
create or replace function public.item_root(p_item_id bigint)
returns bigint language sql stable as $$
  with recursive r(id, next, depth) as (
    select id, merged_into, 0 from public.items where id = p_item_id
    union all
    select i.id, i.merged_into, r.depth + 1 from public.items i join r on i.id = r.next where r.depth < 20
  )
  select id from r where next is null limit 1
$$;

create or replace function public.merge_items(p_from bigint, p_into bigint)
returns void language plpgsql security definer set search_path = public as $$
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
create or replace function public.merge_candidates_decide()
returns trigger language plpgsql security definer set search_path = public as $$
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
  before update of status on public.merge_candidates
  for each row execute function public.merge_candidates_decide();

-- 새 항목과 비슷한(유사도 0.45 이상) 같은 질문의 항목을 최대 3개 검토 목록에 쌓는다
create or replace function public.queue_merge_candidates(p_item_id bigint)
returns void language plpgsql security definer set search_path = public, extensions as $$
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
create or replace function public.register_device(p_device_id uuid, p_variant text default null)
returns public.devices
language plpgsql security definer set search_path = public as $$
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
create or replace function public.set_nickname(p_device_id uuid, p_nickname text)
returns text language plpgsql security definer set search_path = public as $$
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
drop function if exists public.submit_answer(bigint, uuid, text, text, text[], text);
create or replace function public.submit_answer(
  p_question_id bigint,
  p_device_id   uuid,
  p_ip_hash     text,
  p_nickname    text,
  p_items       text[],
  p_note        text,
  p_variant     text default null
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  q          public.questions;
  v_device   public.devices;
  v_answer   public.answers;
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
create or replace function public.report_answer(p_answer_id uuid, p_device_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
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
drop function if exists public.search_items(bigint, text);
create or replace function public.search_items(p_question_id bigint, p_query text)
returns table (item_id bigint, display_name text, mentions int, is_prefix boolean, similarity real)
language sql stable security definer set search_path = public, extensions as $$
  with q as (select public.normalize_item(p_query) as v),
  cand as (
    select a.item_id,
           bool_or(a.normalized like q.v || '%') as is_prefix,
           bool_or(strpos(a.normalized, q.v) > 0) as is_contains,
           max(similarity(a.normalized, q.v)) as sim
    from public.item_aliases a, q
    where a.question_id = p_question_id
      and char_length(q.v) >= 1
      and (strpos(a.normalized, q.v) > 0 or (char_length(q.v) >= 2 and a.normalized % q.v))
    group by a.item_id
  )
  select m.item_id, m.display_name, m.mentions, c.is_prefix, c.sim
  from cand c
  join public.item_mentions m on m.item_id = public.item_root(c.item_id)
  join public.questions qq on qq.id = m.question_id and qq.is_published and qq.opens_at <= now()
  where m.question_id = p_question_id
  order by c.is_prefix desc, c.is_contains desc, m.mentions desc, c.sim desc, m.first_mentioned_at asc
  limit 5
$$;

-- 유사 항목 안내(A-05): 정리값이 같은 항목이 없고, 유사도 0.6 이상인 항목이 있으면 그 하나
create or replace function public.find_similar_item(p_question_id bigint, p_text text)
returns table (item_id bigint, display_name text, mentions int, similarity real)
language sql stable security definer set search_path = public, extensions as $$
  with q as (select public.normalize_item(p_text) as v)
  select m.item_id, m.display_name, m.mentions, similarity(i.normalized, q.v)
  from public.items i
  join public.item_mentions m on m.item_id = i.id
  join public.questions qq on qq.id = i.question_id and qq.is_published and qq.opens_at <= now(), q
  where i.question_id = p_question_id
    and i.merged_into is null
    and char_length(q.v) >= 2
    and not exists (select 1 from public.item_aliases a
                    where a.question_id = p_question_id and a.normalized = q.v)
    and similarity(i.normalized, q.v) >= 0.6
  order by similarity(i.normalized, q.v) desc, m.mentions desc
  limit 1
$$;

-- 7. 취향 비교(C-01): 나와 1개 이상 겹친 답변 수 + 가장 많이 겹친 답 3개
--    겹침 = 두 답변이 공통으로 가진 표준 항목 개수. 숨김·보류 답변과 같은 기기 답변은 제외
create or replace function public.my_matches(p_answer_id uuid, p_limit int default 3)
returns table (answer_id uuid, nickname text, overlap int, matched_total int)
language sql stable security definer set search_path = public as $$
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
create or replace function public.get_surprises(p_question_id bigint, p_limit int default 4)
returns table (item_id bigint, display_name text, mentions int)
language sql stable security definer set search_path = public as $$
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
create or replace function public.vault_stats(p_device_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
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
create or replace function public.recent_answer_counts(p_hours int default 48)
returns table (question_id bigint, recent int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where not a.is_hidden and not a.is_pending
    and a.created_at > now() - make_interval(hours => least(greatest(p_hours, 1), 24 * 30))
  group by a.question_id
$$;

-- ════════ 20261206000003_v2_backfill.sql ════════
-- v2 기존 데이터 이관 (handoff §2 "기존 데이터 이관"). 지우는 데이터 없음:
-- 병합된 항목 행은 merged_into 로 남고, 답변 원문(raw_text)은 그대로다.

-- 1. 모든 항목에 새 정리값 다시 적용 + 답변 원문의 새 정리값을 별칭으로 추가
update public.items set normalized = public.normalize_item(display_name)
where normalized is distinct from public.normalize_item(display_name);

insert into public.item_aliases (question_id, normalized, item_id)
select distinct on (i.question_id, public.normalize_item(ai.raw_text))
       i.question_id, public.normalize_item(ai.raw_text), ai.item_id
from public.answer_items ai join public.items i on i.id = ai.item_id
where public.normalize_item(ai.raw_text) <> ''
order by i.question_id, public.normalize_item(ai.raw_text), ai.item_id
on conflict do nothing;

insert into public.item_aliases (question_id, normalized, item_id)
select question_id, normalized, id from public.items where normalized <> ''
on conflict do nothing;

-- 2. 새 정리값이 같아진 항목 자동 병합 (언급이 가장 많은 항목으로, 같으면 먼저 생긴 항목으로)
do $$
declare r record;
begin
  for r in
    with c as (
      select i.id, i.question_id, i.normalized,
             (select count(*) from public.answer_items ai where ai.item_id = i.id) as n
      from public.items i where i.merged_into is null and i.normalized <> ''
    ), ranked as (
      select c.*, first_value(id) over (partition by question_id, normalized order by n desc, id) as keep_id
      from c
    )
    select id, keep_id from ranked where id <> keep_id
  loop
    perform public.merge_items(r.id, r.keep_id);
  end loop;
end $$;

-- 3. 답변별 항목 수
update public.answers a set item_count = s.n
from (select answer_id, count(*)::smallint as n from public.answer_items group by answer_id) s
where s.answer_id = a.id and a.item_count <> s.n;

-- 4. 유사도 0.45 이상인 같은 질문의 항목 쌍을 병합 검토 목록에 (언급이 적은 쪽이 item_a)
with c as (
  select i.id, i.question_id, i.normalized,
         (select count(*) from public.answer_items ai where ai.item_id = i.id) as n
  from public.items i where i.merged_into is null and char_length(i.normalized) >= 2
)
insert into public.merge_candidates (question_id, item_a, item_b, similarity)
select a.question_id,
       case when a.n < b.n or (a.n = b.n and a.id > b.id) then a.id else b.id end,
       case when a.n < b.n or (a.n = b.n and a.id > b.id) then b.id else a.id end,
       extensions.similarity(a.normalized, b.normalized)
from c a join c b on b.question_id = a.question_id and a.id < b.id
where extensions.similarity(a.normalized, b.normalized) >= 0.45
on conflict do nothing;

-- 5. 기존 답변의 닉네임으로 devices 채우기 (가장 최근 닉네임, 생성 시각 = 첫 답변)
insert into public.devices (device_id, nickname, nickname_custom, created_at, last_seen_at)
select d.device_id, d.nickname, true, s.first_at, s.last_at
from (select distinct on (device_id) device_id, nickname
      from public.answers order by device_id, updated_at desc) d
join (select device_id, min(created_at) as first_at, max(updated_at) as last_at
      from public.answers group by device_id) s using (device_id)
on conflict (device_id) do nothing;

-- 6. IP 해시 보관 7일로 단축
update public.answers set ip_hash = null
where ip_hash is not null and created_at < now() - interval '7 days';

-- 7. 질문 유형 기본값 (카테고리 기준). 주제·시리즈는 운영자가 대시보드에서 입력
update public.questions set qtype = case category
  when 'shop' then 'brand' when 'daily' then 'daily' else 'taste' end
where qtype = 'taste';

-- ════════ 20261206000004_v2_security.sql ════════
-- v2 보안: 새 테이블 RLS, 컬럼 권한, 함수 권한.
-- anon 은 devices·merge_candidates 를 읽지 못한다. topics·series 는 공개.

alter table public.devices          enable row level security;
alter table public.topics           enable row level security;
alter table public.series           enable row level security;
alter table public.merge_candidates enable row level security;

grant select on public.topics, public.series to anon, authenticated;
create policy topics_public_read on public.topics for select to anon, authenticated using (true);
create policy series_public_read on public.series for select to anon, authenticated using (true);

-- answers: 공개 컬럼에 item_count 추가 (device_id, ip_hash, report_count 는 여전히 비공개)
grant select (item_count) on public.answers to anon, authenticated;
-- items: merged_into 공개 (표시명과 같은 수준). normalized 는 비공개 유지
grant select (merged_into) on public.items to anon, authenticated;

-- 다시 만든 함수는 권한이 초기화되므로 다시 준다
revoke all on function public.submit_answer(bigint, uuid, text, text, text[], text, text) from public, anon, authenticated;
revoke all on function public.search_items(bigint, text) from public, anon, authenticated;

-- 읽기 함수: anon 허용
grant execute on function public.normalize_item(text)               to anon, authenticated, service_role;
grant execute on function public.search_items(bigint, text)         to anon, authenticated, service_role;
grant execute on function public.find_similar_item(bigint, text)    to anon, authenticated, service_role;
grant execute on function public.get_surprises(bigint, int)         to anon, authenticated, service_role;
grant execute on function public.my_matches(uuid, int)              to anon, authenticated, service_role;
grant execute on function public.recent_answer_counts(int)          to anon, authenticated, service_role;

-- 서버(service_role) 전용
revoke all on function public.item_root(bigint)                       from public, anon, authenticated;
revoke all on function public.merge_items(bigint, bigint)             from public, anon, authenticated;
revoke all on function public.merge_candidates_decide()               from public, anon, authenticated;
revoke all on function public.queue_merge_candidates(bigint)          from public, anon, authenticated;
revoke all on function public.register_device(uuid, text)             from public, anon, authenticated;
revoke all on function public.set_nickname(uuid, text)                from public, anon, authenticated;
revoke all on function public.report_answer(uuid, uuid, text)         from public, anon, authenticated;
revoke all on function public.vault_stats(uuid)                       from public, anon, authenticated;
revoke all on function public.find_similar_item(bigint, text)         from public;
revoke all on function public.get_surprises(bigint, int)              from public;
revoke all on function public.my_matches(uuid, int)                   from public;
revoke all on function public.recent_answer_counts(int)               from public;

grant execute on function public.item_root(bigint)                                           to service_role;
grant execute on function public.merge_items(bigint, bigint)                                 to service_role;
grant execute on function public.queue_merge_candidates(bigint)                              to service_role;
grant execute on function public.register_device(uuid, text)                                 to service_role;
grant execute on function public.set_nickname(uuid, text)                                    to service_role;
grant execute on function public.submit_answer(bigint, uuid, text, text, text[], text, text) to service_role;
grant execute on function public.report_answer(uuid, uuid, text)                             to service_role;
grant execute on function public.vault_stats(uuid)                                           to service_role;

grant all on public.devices, public.topics, public.series, public.merge_candidates to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ════════ 20261207000001_v23.sql ════════
-- v2.3: 오늘의 질문 지정, 질문–주제 다대다, 실시간 참여 줄, 오늘 답변 수, 많이 찾는 키워드.
-- 모두 추가만 한다 (기존 테이블·함수는 그대로).

-- 오늘의 질문: 운영자가 날짜를 넣으면 그날(한국 시간) 캐러셀 첫 장이 된다. 없으면 가장 최근에 열린 질문
alter table public.questions add column if not exists featured_on date;
create index if not exists questions_featured_idx on public.questions (featured_on) where featured_on is not null;

-- 24시간·48시간·오늘 답변 수
create index if not exists answers_question_created_idx on public.answers (question_id, created_at);

-- 질문–주제 다대다 (질문당 1~3개). questions.topic_id 는 대표 주제로 남긴다
create table if not exists public.question_topics (
  question_id bigint not null references public.questions on delete cascade,
  topic_id    bigint not null references public.topics on delete cascade,
  primary key (question_id, topic_id)
);
create index if not exists question_topics_topic_idx on public.question_topics (topic_id);
insert into public.question_topics (question_id, topic_id)
  select id, topic_id from public.questions where topic_id is not null
  on conflict do nothing;

alter table public.question_topics enable row level security;
grant select on public.question_topics to anon, authenticated;
grant all on public.question_topics to service_role;
drop policy if exists question_topics_public_read on public.question_topics;
create policy question_topics_public_read on public.question_topics for select to anon, authenticated using (true);

-- 한국 시간 오늘 0시
create or replace function public.kst_today_start()
returns timestamptz
language sql stable set search_path = public as $$
  select (date_trunc('day', now() at time zone 'Asia/Seoul')) at time zone 'Asia/Seoul'
$$;

-- 실시간 참여 줄: 최근 1시간 안에 답한 기기 수 + 오늘 답변 수 (기기 id 는 내보내지 않는다)
create or replace function public.live_stats()
returns table (active_1h int, answers_today int)
language sql stable security definer set search_path = public as $$
  select
    (select count(distinct device_id)::int from answers
      where created_at > now() - interval '1 hour' and not is_hidden),
    (select count(*)::int from answers
      where created_at >= kst_today_start() and not is_hidden and not is_pending)
$$;

-- 지금 인기의 "+n 오늘": 질문별 오늘(한국 시간) 답변 수
create or replace function public.today_answer_counts()
returns table (question_id bigint, today int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where not a.is_hidden and not a.is_pending and a.created_at >= kst_today_start()
  group by a.question_id
$$;

-- 많이 찾는 키워드: 공개 질문이 있는 주제를 최근 7일 그 주제 질문의 답변 수 순으로
create or replace function public.topic_trends(p_limit int default 10)
returns table (topic_id bigint, slug text, name text, answers_7d int)
language sql stable security definer set search_path = public as $$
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

revoke all on function public.live_stats() from public;
revoke all on function public.today_answer_counts() from public;
revoke all on function public.topic_trends(int) from public;
grant execute on function public.kst_today_start()   to anon, authenticated, service_role;
grant execute on function public.live_stats()        to anon, authenticated, service_role;
grant execute on function public.today_answer_counts() to anon, authenticated, service_role;
grant execute on function public.topic_trends(int)   to anon, authenticated, service_role;

-- ════════ 20261207000002_similar_display.sql ════════
-- v2.3+ 표기 가이드
-- 1) 한글 오타·맞춤법 변형(떡뽁이·자장면·김치찌게)도 "혹시 ○○인가요?" 안내와 병합 검토 목록에 오르게:
--    글자 단위 유사도(pg_trgm)는 한글 한 글자 차이를 크게 보므로, 자모로 풀어 편집 거리를 함께 본다.
--    숫자가 다르면(시즌1/시즌2) 비슷하다고 보지 않는다. 안내는 추천일 뿐이고 [그대로 두기]면 쓴 대로 등록된다.
-- 2) 순위에 보이는 표시 이름 = 가장 많이 쓰인 표기 (같으면 먼저 쓴 표기). 운영자가 display_locked 를 켜면 고정.
-- 기존 함수의 이름·인자·반환 열은 그대로 둔다 (운영 중인 코드가 그대로 부른다).

-- 편집 거리 (확장 없이). 길이 차이가 p_max 보다 크면 바로 p_max + 1
create or replace function public.edit_distance(a text, b text, p_max int)
returns int
language plpgsql immutable set search_path = public as $$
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
create or replace function public.hangul_jamo(t text)
returns text
language plpgsql immutable set search_path = public as $$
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
create or replace function public.item_closeness(a text, b text)
returns real
language sql immutable set search_path = public, extensions as $$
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
create or replace function public.find_similar_item(p_question_id bigint, p_text text)
returns table (item_id bigint, display_name text, mentions int, similarity real)
language sql stable security definer set search_path = public, extensions as $$
  with q as (select public.normalize_item(p_text) as v),
  c as (
    select m.item_id, m.display_name, m.mentions, public.item_closeness(i.normalized, q.v) as s
    from public.items i
    join public.item_mentions m on m.item_id = i.id
    join public.questions qq on qq.id = i.question_id and qq.is_published and qq.opens_at <= now(), q
    where i.question_id = p_question_id
      and i.merged_into is null
      and char_length(q.v) >= 2
      and abs(char_length(i.normalized) - char_length(q.v)) <= 4
      and not exists (select 1 from public.item_aliases a
                      where a.question_id = p_question_id and a.normalized = q.v)
  )
  select item_id, display_name, mentions, s from c
  where s >= 0.6
  order by s desc, mentions desc
  limit 1
$$;

-- 병합 검토 목록: 새 항목이 생길 때 비슷한 항목 최대 3개 (글자 유사도 0.45 이상 또는 자모 오타)
create or replace function public.queue_merge_candidates(p_item_id bigint)
returns void language plpgsql security definer set search_path = public, extensions as $$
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
alter table public.items add column if not exists display_locked boolean not null default false;

create or replace function public.refresh_display_name(p_item_id bigint)
returns void
language sql security definer set search_path = public as $$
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

create or replace function public.answer_items_display_trg()
returns trigger
language plpgsql security definer set search_path = public as $$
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

drop trigger if exists answer_items_display on public.answer_items;
create trigger answer_items_display
  after insert or update of item_id or delete on public.answer_items
  for each row execute function public.answer_items_display_trg();

-- 이미 있는 항목도 한 번 맞춘다
select public.refresh_display_name(id) from public.items where merged_into is null;

revoke all on function public.refresh_display_name(bigint) from public, anon, authenticated;
revoke all on function public.answer_items_display_trg() from public, anon, authenticated;
revoke all on function public.find_similar_item(bigint, text) from public;
revoke all on function public.queue_merge_candidates(bigint) from public, anon, authenticated;
grant execute on function public.edit_distance(text, text, int) to anon, authenticated, service_role;
grant execute on function public.hangul_jamo(text)             to anon, authenticated, service_role;
grant execute on function public.item_closeness(text, text)    to anon, authenticated, service_role;
grant execute on function public.find_similar_item(bigint, text) to anon, authenticated, service_role;
grant execute on function public.queue_merge_candidates(bigint) to service_role;
grant execute on function public.refresh_display_name(bigint)  to service_role;

-- ════════ 20261217000001_v3.sql ════════
-- v3 그랜드오픈: 회원(profiles)·관리자·에디터 픽·코리아픽·질문 상태·기기 연결.
-- 기준: docs/handoff/pickorea-v2-local-handoff.md V3-3 ~ V3-7, docs/handoff/pickorea-v3-결정사항.md
--
-- · 기존 행을 지우지 않는다. 지금 배포된 v2 코드의 조회·RPC 이름·인자·반환 열은 그대로다.
-- · 집계에 세는 답 = source 'user' + 숨김·보류 아님 + superseded_at 없음 (아래에서 모두 같은 조건을 쓴다).
-- · 관리자 쓰기는 로그인한 관리자의 세션으로 한다(RLS is_admin()). 화면·서버·DB 세 곳에서 확인한다.
--   누가 관리자인지(ADMIN_EMAILS)는 서버가 구글 로그인 뒤 profiles.is_admin 에 적는다. 회원은 이 값을 못 바꾼다.

-- ═══ 1. 회원 ═════════════════════════════════════════════

create table public.profiles (
  user_id             uuid primary key references auth.users on delete cascade,
  nickname            text not null check (char_length(nickname) between 2 and 12),
  age_band            text check (age_band in ('14_19', '20s', '30s', '40s', '50s', '60p')),
  gender              text check (gender in ('male', 'female', 'none')),
  consent_demo        boolean not null default false,  -- 연령대·성별을 통계에 써도 되는지
  consent_marketing   boolean not null default false,
  is_over_14          boolean not null check (is_over_14),  -- 14세 미만은 가입 행을 만들지 않는다
  is_admin            boolean not null default false,
  terms_agreed_at     timestamptz not null default now(),
  marketing_agreed_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin from profiles p where p.user_id = auth.uid()), false)
$$;

create or replace function public.assert_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

alter table public.devices
  add column user_id uuid references auth.users on delete set null;
create index devices_user_idx on public.devices (user_id) where user_id is not null;

-- ═══ 2. 답변: 회원·에디터·중복 정리 ═══════════════════════

alter table public.answers
  add column user_id       uuid references auth.users on delete set null,  -- 공개 금지
  add column source        text not null default 'user' check (source in ('user', 'editor')),
  add column superseded_at timestamptz,  -- 기기 연결 때 같은 질문의 더 최근 답이 있어 내려간 답 (신고 숨김과 구분)
  alter column device_id drop not null,
  add constraint answers_device_required check (source = 'editor' or device_id is not null);

-- 기기당 질문당 1개: 내려간 답은 빼고 센다
alter table public.answers drop constraint answers_question_id_device_id_key;
create unique index answers_question_device_key on public.answers (question_id, device_id)
  where source = 'user' and superseded_at is null;
-- 회원당 질문당 1개, 에디터 픽은 관리자당 질문당 1개 (항목 1~5개)
create unique index answers_question_user_key on public.answers (question_id, user_id, source)
  where user_id is not null and superseded_at is null;
create index answers_user_idx on public.answers (user_id, created_at desc) where user_id is not null;

-- security_invoker 뷰가 이 두 컬럼을 보므로 공개해야 한다. device_id·user_id 는 계속 비공개
grant select (source, superseded_at) on public.answers to anon, authenticated;

drop policy answers_public_read on public.answers;
create policy answers_public_read on public.answers
  for select to anon, authenticated
  using (not is_hidden and not is_pending and superseded_at is null
         and exists (select 1 from public.questions q where q.id = question_id));

-- ═══ 3. 질문 상태 ════════════════════════════════════════
-- 공개 여부는 지금처럼 is_published + opens_at/closes_at 이 정한다 → 크론이 실패해도 제시각에 열리고 닫힌다.
-- status 는 관리자 화면용 값이고 트리거가 둘을 맞춘다. 오늘의 질문은 featured_on(날짜)을 그대로 쓴다.

alter table public.questions
  add column status text not null default 'scheduled'
    check (status in ('draft', 'scheduled', 'open', 'closed', 'hidden')),
  add column korea_pick_candidate boolean not null default false;

create or replace function public.questions_status_trg()
returns trigger language plpgsql set search_path = public as $$
declare
  v_changed boolean := tg_op = 'UPDATE' and new.status is distinct from old.status;
begin
  -- 초안·숨김
  if new.status in ('draft', 'hidden') then
    if tg_op = 'UPDATE' and not v_changed and new.is_published and not old.is_published then
      new.status := 'scheduled';  -- 대시보드에서 is_published 만 켠 경우: 아래에서 시각으로 정한다
    else
      new.is_published := false;
      return new;
    end if;
  end if;
  if not new.is_published then
    if v_changed and old.status in ('draft', 'hidden') then
      new.is_published := true;   -- 초안·숨김 → 공개
    else
      new.status := case when tg_op = 'UPDATE' and old.is_published then 'hidden' else 'draft' end;
      return new;
    end if;
  end if;
  -- 관리자가 바로 열기·마감을 누른 경우 시각을 맞춘다
  if v_changed and new.status = 'open' and new.opens_at > now() then
    new.opens_at := now();
  elsif v_changed and new.status = 'closed' and new.closes_at > now() then
    if new.opens_at >= now() then raise exception 'question_not_open_yet'; end if;
    new.closes_at := now();
  end if;
  new.status := case when now() < new.opens_at then 'scheduled'
                     when now() < new.closes_at then 'open'
                     else 'closed' end;
  return new;
end $$;

create trigger questions_status
  before insert or update on public.questions
  for each row execute function public.questions_status_trg();

-- 크론용: 시각이 지난 질문의 status 를 맞추고 바뀐 수를 돌려준다
create or replace function public.sync_question_status()
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  update questions set status = case when now() < opens_at then 'scheduled'
                                     when now() < closes_at then 'open' else 'closed' end
  where is_published
    and status is distinct from case when now() < opens_at then 'scheduled'
                                     when now() < closes_at then 'open' else 'closed' end;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

update public.questions set is_published = is_published;  -- 기존 질문의 status 채우기 (트리거)
create index questions_status_idx on public.questions (status, opens_at);

-- ═══ 4. 코리아픽 ═════════════════════════════════════════

create table public.korea_picks (
  id           bigint generated always as identity primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  question_id  bigint not null references public.questions on delete restrict,
  title        text not null check (char_length(title) between 2 and 80),
  subtitle     text,
  next_question_id bigint references public.questions on delete set null,  -- 이어지는 질문 ([나도 적어보기])
  pick_type    text not null default 'data' check (pick_type in ('data', 'editor')),
  theme        text check (theme in ('travel', 'food', 'product', 'content')),  -- 목록의 유형 필터 (여행·음식·제품·콘텐츠)
  segment      jsonb check (segment is null or jsonb_typeof(segment) = 'object'),  -- {"age_band":"20s","gender":"male"}
  sample_n     int,           -- 발행 시점의 실제 답 수 (트리거가 채움)
  as_of        date,          -- "… 기준" 날짜 (트리거가 채움)
  status       text not null default 'draft' check (status in ('draft', 'published')),
  is_sponsored boolean not null default false,
  sponsor_name text,
  cover_url    text,
  intro        text,
  surprise_items jsonb not null default '[]'  -- 의외의 선택: 항목명 배열 ["강릉", "속초"]
    check (jsonb_typeof(surprise_items) = 'array' and not jsonb_path_exists(surprise_items, 'strict $[*] ? (@.type() != "string")')),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (not is_sponsored or sponsor_name is not null),
  check (status = 'draft' or (published_at is not null and theme is not null))
);
create index korea_picks_published_idx on public.korea_picks (published_at desc) where status = 'published';
create index korea_picks_question_idx on public.korea_picks (question_id);
create index korea_picks_next_question_idx on public.korea_picks (next_question_id);
-- 주의: questions 로 가는 FK 가 둘이라 앱에서 묶어 읽을 때 이름을 적는다
--   questions!korea_picks_question_id_fkey(...), questions!korea_picks_next_question_id_fkey(...)

create table public.korea_pick_items (
  id              bigint generated always as identity primary key,
  pick_id         bigint not null references public.korea_picks on delete cascade,
  rank            smallint not null check (rank between 1 and 10),
  item_id         bigint references public.items on delete set null,
  headline        text not null check (char_length(headline) between 1 and 80),
  body            text,
  quote_answer_id uuid references public.answers on delete set null,
  -- [{"label": "...", "url": "https://...", "kind": "info" | "affiliate"}] 모양이 아니면 저장되지 않는다
  links           jsonb not null default '[]' check (jsonb_typeof(links) = 'array'
    and not jsonb_path_exists(links, 'strict $[*] ? (@.type() != "object")')
    and not jsonb_path_exists(links, '$[*] ? (!(@.label.type() == "string" && @.label != "" && @.url like_regex "^https?://" && (@.kind == "info" || @.kind == "affiliate")))')),
  image_url       text,
  picked_n        int,        -- 발행 시점에 이 항목을 적은 수 (트리거가 채움)
  unique (pick_id, rank)
);
create index korea_pick_items_item_idx on public.korea_pick_items (item_id);
create index korea_pick_items_quote_idx on public.korea_pick_items (quote_answer_id);

-- 발행 조건: 실제 답(세그먼트면 그 집단) 30개 이상. 모자라면 pick_type 'editor' 로만 낼 수 있다
create or replace function public.korea_picks_publish_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  new.updated_at := now();
  if new.status <> 'published' or (tg_op = 'UPDATE' and old.status = 'published') then return new; end if;
  if not exists (select 1 from korea_pick_items where pick_id = new.id) then
    raise exception 'pick_items_required';  -- 초안으로 저장하고 항목을 넣은 뒤 발행한다
  end if;
  select coalesce(array_agg(a.id), '{}') into v_ids
  from answers a left join profiles p on p.user_id = a.user_id and p.consent_demo
  where a.question_id = new.question_id
    and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    and (new.segment is null
         or (p.user_id is not null
             and (new.segment ->> 'age_band' is null or p.age_band = new.segment ->> 'age_band')
             and (new.segment ->> 'gender' is null or p.gender = new.segment ->> 'gender')));
  if cardinality(v_ids) < 30 and (new.pick_type = 'data' or new.segment is not null) then
    raise exception 'not_enough_answers';
  end if;
  new.sample_n := cardinality(v_ids);
  new.as_of := (now() at time zone 'Asia/Seoul')::date;
  new.published_at := coalesce(new.published_at, now());
  update korea_pick_items k set picked_n = case when k.item_id is null then null else
    (select count(*) from answer_items ai where ai.item_id = item_root(k.item_id) and ai.answer_id = any (v_ids)) end
  where k.pick_id = new.id;
  return new;
end $$;

create trigger korea_picks_publish
  before insert or update on public.korea_picks
  for each row execute function public.korea_picks_publish_trg();

-- ═══ 5. 집계: 실제 답만 ══════════════════════════════════

create or replace view public.item_mentions with (security_invoker = true) as
select i.question_id,
       i.id                  as item_id,
       i.display_name,
       count(*)::int         as mentions,
       min(a.created_at)     as first_mentioned_at
from public.items i
join public.answer_items ai on ai.item_id = i.id
join public.answers a       on a.id = ai.answer_id
where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
group by i.id;

create or replace view public.question_stats with (security_invoker = true) as
select q.id as question_id,
       (select count(*)::int from public.answers a
         where a.question_id = q.id
           and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null) as answer_count
from public.questions q;

create or replace function public.live_stats()
returns table (active_1h int, answers_today int)
language sql stable security definer set search_path = public as $$
  select
    (select count(distinct coalesce(user_id, device_id))::int from answers
      where created_at > now() - interval '1 hour'
        and source = 'user' and not is_hidden and superseded_at is null),
    (select count(*)::int from answers
      where created_at >= kst_today_start()
        and source = 'user' and not is_hidden and not is_pending and superseded_at is null)
$$;

create or replace function public.today_answer_counts()
returns table (question_id bigint, today int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    and a.created_at >= kst_today_start()
  group by a.question_id
$$;

create or replace function public.recent_answer_counts(p_hours int default 48)
returns table (question_id bigint, recent int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    and a.created_at > now() - make_interval(hours => least(greatest(p_hours, 1), 24 * 30))
  group by a.question_id
$$;

create or replace function public.topic_trends(p_limit int default 10)
returns table (topic_id bigint, slug text, name text, answers_7d int)
language sql stable security definer set search_path = public as $$
  select t.id, t.slug, t.name,
         coalesce((select count(*)::int from answers a
                    join question_topics qt2 on qt2.question_id = a.question_id and qt2.topic_id = t.id
                   where a.created_at > now() - interval '7 days'
                     and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null), 0)
  from topics t
  where exists (select 1 from question_topics qt join questions q on q.id = qt.question_id
                 where qt.topic_id = t.id and q.is_published and q.opens_at <= now())
  order by 4 desc, t.name
  limit least(greatest(p_limit, 1), 30)
$$;

create or replace function public.my_matches(p_answer_id uuid, p_limit int default 3)
returns table (answer_id uuid, nickname text, overlap int, matched_total int)
language sql stable security definer set search_path = public as $$
  with o as (
    select b.answer_id, count(*)::int as overlap
    from answer_items a
    join answer_items b on b.item_id = a.item_id and b.answer_id <> a.answer_id
    join answers me  on me.id = a.answer_id
    join answers ans on ans.id = b.answer_id
    where a.answer_id = p_answer_id
      and me.source = 'user' and not me.is_hidden
      and ans.source = 'user' and not ans.is_hidden and not ans.is_pending and ans.superseded_at is null
      and ans.device_id <> me.device_id
      and (ans.user_id is null or ans.user_id is distinct from me.user_id)
    group by b.answer_id
  )
  select o.answer_id, ans.nickname, o.overlap, (count(*) over ())::int
  from o join answers ans on ans.id = o.answer_id
  order by o.overlap desc, ans.like_count desc, ans.created_at desc
  limit least(greatest(p_limit, 0), 10)
$$;

-- 표시 이름 = 실제 답에서 가장 많이 쓰인 표기 (에디터 표기는 세지 않는다)
create or replace function public.refresh_display_name(p_item_id bigint)
returns void
language sql security definer set search_path = public as $$
  update items i set display_name = s.raw
  from (
    select btrim(ai.raw_text) as raw
    from answer_items ai
    join answers a on a.id = ai.answer_id
    where ai.item_id = p_item_id
      and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    group by btrim(ai.raw_text)
    order by count(*) desc, min(a.created_at) asc
    limit 1
  ) s
  where i.id = p_item_id
    and not i.display_locked
    and i.display_name is distinct from s.raw
$$;

-- ═══ 6. 내 것 = 이 기기 + 이 기기가 연결된 회원 ════════════

create or replace function public.owned_answers(p_device_id uuid)
returns setof public.answers
language sql stable security definer set search_path = public as $$
  select a.* from answers a
  where a.source = 'user' and a.superseded_at is null
    and (a.device_id = p_device_id
         or a.user_id = (select d.user_id from devices d where d.device_id = p_device_id))
$$;

create or replace function public.vault_stats(p_device_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'questions', (select count(*) from owned_answers(p_device_id)),
    'items',     (select count(*) from answer_items ai join owned_answers(p_device_id) a on a.id = ai.answer_id),
    'shared',    (select count(*) from answer_items ai
                  join owned_answers(p_device_id) a on a.id = ai.answer_id
                  join item_mentions m on m.item_id = ai.item_id
                  where m.mentions >= 2)
  )
$$;

create or replace function public.delete_answer(p_answer_id uuid, p_device_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v answers;
begin
  select * into v from owned_answers(p_device_id) where id = p_answer_id;
  if not found then return false; end if;
  -- 같은 질문에서 내려가 있던 내 답도 함께 지운다
  if v.user_id is not null then
    delete from answers where question_id = v.question_id and user_id = v.user_id
                          and source = 'user' and superseded_at is not null;
  end if;
  delete from answers where id = v.id;
  return true;
end $$;

create or replace function public.set_nickname(p_device_id uuid, p_nickname text)
returns text language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 2 and 12 then raise exception 'invalid_nickname'; end if;
  if contains_banned(p_nickname) then raise exception 'banned_content'; end if;
  v_user := (register_device(p_device_id)).user_id;
  update devices set nickname = p_nickname, nickname_custom = true
  where device_id = p_device_id or user_id = v_user;
  update answers set nickname = p_nickname
  where source = 'user' and (device_id = p_device_id or user_id = v_user);
  update profiles set nickname = p_nickname, updated_at = now() where user_id = v_user;
  return p_nickname;
end $$;

-- 기기를 회원에 연결 (로그인 뒤 서버가 부른다. /welcome 을 마쳐 profiles 가 있어야 한다)
-- 다른 회원에 연결된 기기면 옮기지 않고 linked=false → 앱이 새 기기 쿠키를 발급해 다시 부른다
create or replace function public.link_device(p_device_id uuid, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_device devices;
  v_nick   text;
  v_lost   uuid[];
  v_n      int;
begin
  select nickname into v_nick from profiles where user_id = p_user_id;
  if not found then raise exception 'profile_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('link:' || p_user_id::text, 0));
  v_device := register_device(p_device_id);
  if v_device.user_id is not null and v_device.user_id <> p_user_id then
    return jsonb_build_object('linked', false, 'reason', 'other_user');
  end if;

  -- 같은 질문에 답이 여럿이면 가장 최근 것만 남긴다
  with mine as (
    select id, row_number() over (partition by question_id order by updated_at desc, created_at desc, id) as rn
    from answers
    where source = 'user' and superseded_at is null
      and (user_id = p_user_id or (device_id = p_device_id and user_id is null))
  ), down as (
    update answers a set superseded_at = now() from mine where mine.id = a.id and mine.rn > 1 returning a.id
  )
  select coalesce(array_agg(id), '{}') into v_lost from down;

  update answers set user_id = p_user_id, nickname = v_nick
  where source = 'user' and device_id = p_device_id and user_id is null;
  get diagnostics v_n = row_count;
  update devices set user_id = p_user_id, nickname = v_nick, nickname_custom = true where device_id = p_device_id;

  perform refresh_display_name(s.item_id)
  from (select distinct item_id from answer_items where answer_id = any (v_lost)) s;
  return jsonb_build_object('linked', true, 'answers', v_n, 'superseded', cardinality(v_lost));
end $$;

-- 탈퇴: 답을 지우거나(true) 이름·기기·계정 연결을 끊고 남긴다(false). 이어서 서버가 auth 계정을 지운다
create or replace function public.withdraw_member(p_user_id uuid, p_delete_answers boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from answers where user_id = p_user_id and source = 'user'
                        and (p_delete_answers or superseded_at is not null);
  update answers set user_id = null, device_id = gen_random_uuid(), nickname = '탈퇴한 픽커', ip_hash = null
  where user_id = p_user_id and source = 'user';
  delete from devices where user_id = p_user_id;
  delete from profiles where user_id = p_user_id;
end $$;

-- ═══ 7. 답변 등록: 항목 연결을 함수로 빼서 에디터 픽과 함께 쓴다 ═══

-- 항목 글자 검사 → 빈 칸을 뺀 목록
create or replace function public.clean_items(p_items text[], p_max int)
returns text[] language plpgsql stable security definer set search_path = public as $$
declare v_items text[]; v_raw text;
begin
  select array_agg(btrim(x) order by ord) into v_items
  from unnest(coalesce(p_items, '{}')) with ordinality as t(x, ord)
  where btrim(x) <> '';
  if v_items is null or cardinality(v_items) > p_max then raise exception 'invalid_items'; end if;
  foreach v_raw in array v_items loop
    if char_length(v_raw) > 40 then raise exception 'item_too_long'; end if;
    if contains_banned(v_raw) then raise exception 'banned_content'; end if;
  end loop;
  return v_items;
end $$;

-- 답변의 항목을 새로 쓴다: ① 별칭 ② 같은 정리값의 항목 ③ 새 항목(+ 병합 검토 적재)
create or replace function public.write_answer_items(p_answer_id uuid, p_question_id bigint, p_items text[])
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_raw text; v_norm text; v_item_id bigint; v_pos int := 0;
  v_seen text[] := '{}';
  v_new_ids bigint[] := '{}';
begin
  delete from answer_items where answer_id = p_answer_id;
  foreach v_raw in array p_items loop
    v_norm := normalize_item(v_raw);
    continue when v_norm = '' or v_norm = any (v_seen);
    v_seen := v_seen || v_norm;

    -- 같은 항목이 동시에 처음 들어오는 경우를 막는 잠금
    perform pg_advisory_xact_lock(hashtextextended(p_question_id::text || ':' || v_norm, 0));
    v_item_id := null;
    select item_root(item_id) into v_item_id from item_aliases
    where question_id = p_question_id and normalized = v_norm;
    if v_item_id is null then
      select id into v_item_id from items
      where question_id = p_question_id and normalized = v_norm and merged_into is null
      order by id limit 1;
      if v_item_id is null then
        insert into items (question_id, display_name, normalized)
        values (p_question_id, v_raw, v_norm) returning id into v_item_id;
        v_new_ids := v_new_ids || v_item_id;
      end if;
      insert into item_aliases (question_id, normalized, item_id) values (p_question_id, v_norm, v_item_id)
      on conflict do nothing;
    end if;

    v_pos := v_pos + 1;
    insert into answer_items (answer_id, item_id, raw_text, position)
    values (p_answer_id, v_item_id, v_raw, v_pos)
    on conflict (answer_id, item_id) do nothing;  -- 다른 정리값이 같은 항목(별칭)에 연결된 경우
  end loop;

  if v_pos = 0 then raise exception 'invalid_items'; end if;
  update answers set item_count = (select count(*) from answer_items where answer_id = p_answer_id)
  where id = p_answer_id;
  foreach v_item_id in array v_new_ids loop
    perform queue_merge_candidates(v_item_id);
  end loop;
end $$;

-- v2 와 이름·인자·반환이 같다. 달라진 점: 회원에 연결된 기기면 회원의 답을 찾고 user_id 를 남긴다
create or replace function public.submit_answer(
  p_question_id bigint,
  p_device_id   uuid,
  p_ip_hash     text,
  p_nickname    text,
  p_items       text[],
  p_note        text,
  p_variant     text default null
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  q          questions;
  v_device   devices;
  v_answer   answers;
  v_is_edit  boolean := false;
  v_pending  boolean := false;
  v_items    text[];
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
  v_items := clean_items(p_items, q.max_items);
  if contains_banned(p_nickname) or contains_banned(p_note) then raise exception 'banned_content'; end if;

  -- 기기: 없으면 만들고(자동 이름), 닉네임을 직접 보냈고 아직 자동 이름이면 그 이름으로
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
  where question_id = q.id and source = 'user' and superseded_at is null
    and (device_id = p_device_id or user_id = v_device.user_id)
  for update;

  if found then
    v_is_edit := true;
    v_answer_id := v_answer.id;
    update answers set nickname = v_nickname, note = p_note, updated_at = now()
    where id = v_answer_id;
  else
    if (select count(*) from answers
        where device_id = p_device_id and created_at > now() - interval '1 day') >= 30
       or (p_ip_hash is not null and (
        select count(*) from answers
        where ip_hash = p_ip_hash and created_at > now() - interval '1 day') >= 20) then
      v_pending := true;
    end if;
    insert into answers (question_id, device_id, user_id, nickname, note, ip_hash, is_pending)
    values (q.id, p_device_id, v_device.user_id, v_nickname, p_note, p_ip_hash, v_pending)
    returning id into v_answer_id;
  end if;

  perform write_answer_items(v_answer_id, q.id, v_items);

  return jsonb_build_object('answer_id', v_answer_id, 'is_edit', v_is_edit,
                            'pending', coalesce(v_answer.is_pending, v_pending),
                            'nickname', v_nickname, 'nickname_custom', v_device.nickname_custom);
end $$;

-- ═══ 8. 새 뷰 ════════════════════════════════════════════

-- 에디터 픽 항목 (공개. RLS 그대로 적용)
create view public.editor_picks with (security_invoker = true) as
select a.question_id, a.id as answer_id, ai.item_id, ai.raw_text, ai.position, a.note
from public.answers a
join public.answer_items ai on ai.answer_id = a.id
where a.source = 'editor' and not a.is_hidden;

-- 실제 답 지표 (서버 전용). day null = 전체
create view public.real_metrics as
select (a.created_at at time zone 'Asia/Seoul')::date as day,
       count(*)::int as answers,
       count(distinct coalesce(a.user_id, a.device_id))::int as participants
from public.answers a
where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
group by grouping sets (((a.created_at at time zone 'Asia/Seoul')::date), ());

-- 집단별 언급 (서버 전용): 통계 동의한 회원의 실제 답, 집단 답이 30개 이상인 것만.
-- age_band·gender 가 null 이면 "그 기준으로는 나누지 않음"
create view public.segment_mentions as
with base as (
  select a.id, a.question_id, p.age_band, nullif(p.gender, 'none') as gender
  from public.answers a
  join public.profiles p on p.user_id = a.user_id and p.consent_demo
  where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
), member as (
  select id, question_id, age_band, gender from base where age_band is not null and gender is not null
  union all
  select id, question_id, age_band, null from base where age_band is not null
  union all
  select id, question_id, null, gender from base where gender is not null
), seg as (
  select question_id, age_band, gender, count(*)::int as sample_n
  from member group by question_id, age_band, gender having count(*) >= 30
)
select s.question_id, s.age_band, s.gender, s.sample_n, i.id as item_id, i.display_name, count(*)::int as mentions
from seg s
join member m on m.question_id = s.question_id
             and m.age_band is not distinct from s.age_band and m.gender is not distinct from s.gender
join public.answer_items ai on ai.answer_id = m.id
join public.items i on i.id = ai.item_id
group by s.question_id, s.age_band, s.gender, s.sample_n, i.id;

-- ═══ 9. 관리자 함수 (로그인한 관리자 세션으로만 동작) ═══════

-- 에디터 픽 저장: 질문당 항목 1~5개. 예약·초안 질문에도 넣을 수 있다. 빈 목록이면 삭제
create or replace function public.admin_save_editor_pick(p_question_id bigint, p_items text[], p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_items text[]; v_max int;
begin
  perform assert_admin();
  select max_items into v_max from questions where id = p_question_id;
  if not found then raise exception 'question_not_found'; end if;
  if not exists (select 1 from unnest(coalesce(p_items, '{}')) x where btrim(x) <> '') then
    delete from answers where question_id = p_question_id and source = 'editor' and user_id = auth.uid();
    return null;
  end if;
  v_items := clean_items(p_items, v_max);
  p_note := nullif(btrim(coalesce(p_note, '')), '');
  if contains_banned(p_note) then raise exception 'banned_content'; end if;
  select id into v_id from answers
  where question_id = p_question_id and source = 'editor' and user_id = auth.uid() for update;
  if found then
    update answers set note = p_note, updated_at = now() where id = v_id;
  else
    insert into answers (question_id, user_id, source, nickname, note)
    values (p_question_id, auth.uid(), 'editor', '에디터', p_note) returning id into v_id;
  end if;
  perform write_answer_items(v_id, p_question_id, v_items);
  return v_id;
end $$;

-- 질문 CSV 일괄 등록. 한 행 = {열 이름: 값(글자)} 이고 열 이름은 CSV 그대로다:
--   title, category, topics("여행|겨울"), qtype, period_days 또는 closes_at, opens_at(한국 시간), placeholder_hint,
--   editor_picks("강릉|제주"), korea_pick_candidate, is_sponsored. 모르는 열(group 등)은 무시한다.
-- 한 행이라도 틀리면 "row 3: ..." 오류로 전부 취소한다. 제목과 여는 시각이 모두 같은 질문은 건너뛴다
-- (같은 파일을 두 번 올려도 늘지 않고, 예전 질문을 새 날짜로 다시 여는 것은 된다).
create or replace function public.admin_import_questions(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r        jsonb;
  v_n      int := 0;
  v_done   int := 0;
  v_skip   text[] := '{}';
  v_title  text;
  v_opens  timestamptz;
  v_closes timestamptz;
  v_topics text[];
  v_topic  text;
  v_tid    bigint;
  v_first  bigint;
  v_qid    bigint;
begin
  perform assert_admin();
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'invalid_rows'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_n := v_n + 1;
    begin
      v_title := btrim(coalesce(r ->> 'title', ''));
      v_opens := nullif(btrim(r ->> 'opens_at'), '')::timestamp at time zone 'Asia/Seoul';
      if v_opens is null then raise exception 'opens_at_required'; end if;
      if exists (select 1 from questions where title = v_title and opens_at = v_opens) then
        v_skip := v_skip || v_title;
        continue;
      end if;
      v_closes := coalesce(nullif(btrim(r ->> 'closes_at'), '')::timestamp at time zone 'Asia/Seoul',
                           v_opens + make_interval(days => nullif(btrim(r ->> 'period_days'), '')::int));
      if v_closes is null then raise exception 'period_days_or_closes_at_required'; end if;

      insert into questions (title, category, qtype, opens_at, closes_at, placeholder, is_sponsored, korea_pick_candidate)
      values (v_title, (r ->> 'category')::category, coalesce(nullif(btrim(r ->> 'qtype'), ''), 'taste'), v_opens, v_closes,
              nullif(btrim(r ->> 'placeholder_hint'), ''),
              coalesce(nullif(btrim(r ->> 'is_sponsored'), '')::boolean, false),
              coalesce(nullif(btrim(r ->> 'korea_pick_candidate'), '')::boolean, false))
      returning id into v_qid;

      v_topics := array(select btrim(x) from unnest(string_to_array(coalesce(r ->> 'topics', ''), '|')) x where btrim(x) <> '');
      if cardinality(v_topics) > 3 then raise exception 'too_many_topics'; end if;
      v_first := null;
      foreach v_topic in array v_topics loop
        select id into v_tid from topics where name = v_topic order by id limit 1;
        if v_tid is null then raise exception 'unknown_topic: %', v_topic; end if;
        insert into question_topics (question_id, topic_id) values (v_qid, v_tid) on conflict do nothing;
        v_first := coalesce(v_first, v_tid);
      end loop;
      update questions set topic_id = v_first where id = v_qid;

      if btrim(coalesce(r ->> 'editor_picks', '')) <> '' then
        perform admin_save_editor_pick(v_qid, string_to_array(r ->> 'editor_picks', '|'));
      end if;
      v_done := v_done + 1;
    exception when others then
      raise exception 'row %: %', v_n, sqlerrm;
    end;
  end loop;
  return jsonb_build_object('inserted', v_done, 'skipped', to_jsonb(v_skip));
end $$;

create or replace function public.admin_set_answer_hidden(p_answer_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  update answers set is_hidden = p_hidden, is_pending = false where id = p_answer_id;
  if not found then raise exception 'answer_not_found'; end if;
  perform refresh_display_name(item_id) from answer_items where answer_id = p_answer_id;
end $$;

-- 신고·보류 목록. 신고한 기기 ID 는 내보내지 않는다
create or replace function public.admin_report_queue(p_limit int default 100)
returns table (answer_id uuid, question_id bigint, question_title text, nickname text, note text, items text[],
               is_hidden boolean, is_pending boolean, reports int, reasons text[], first_reported_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  select a.id, a.question_id, q.title, a.nickname, a.note,
         array(select ai.raw_text from answer_items ai where ai.answer_id = a.id order by ai.position),
         a.is_hidden, a.is_pending,
         (select count(*)::int from reports r where r.answer_id = a.id),
         array(select distinct r.reason from reports r where r.answer_id = a.id and r.reason is not null),
         (select min(r.created_at) from reports r where r.answer_id = a.id)
  from answers a join questions q on q.id = a.question_id
  where a.is_pending or a.report_count > 0
  order by a.is_hidden desc, a.is_pending desc, a.created_at desc
  limit least(greatest(p_limit, 1), 500);
end $$;

-- 실제 지표: 한국 날짜별 실제 답·참여자·새 기기·새 회원. day 가 null 인 줄은 전체 합계
create or replace function public.admin_real_metrics(p_days int default 30)
returns table (day date, answers int, participants int, new_devices int, new_members int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  with d as (
    select g::date as dd
    from generate_series((now() at time zone 'Asia/Seoul')::date - (least(greatest(p_days, 1), 366) - 1),
                         (now() at time zone 'Asia/Seoul')::date, interval '1 day') g
    union all select null::date
  )
  select d.dd, coalesce(m.answers, 0), coalesce(m.participants, 0),
         (select count(*)::int from devices v
           where d.dd is null or (v.created_at at time zone 'Asia/Seoul')::date = d.dd),
         (select count(*)::int from profiles p
           where not p.is_admin and (d.dd is null or (p.created_at at time zone 'Asia/Seoul')::date = d.dd))
  from d left join real_metrics m on m.day is not distinct from d.dd
  order by d.dd nulls first;
end $$;

-- ═══ 10. 보안 ════════════════════════════════════════════

alter table public.profiles         enable row level security;
alter table public.korea_picks      enable row level security;
alter table public.korea_pick_items enable row level security;

revoke all on public.profiles, public.korea_picks, public.korea_pick_items,
              public.editor_picks, public.real_metrics, public.segment_mentions from public, anon, authenticated;
grant all on public.profiles, public.korea_picks, public.korea_pick_items to service_role;
grant select on public.editor_picks, public.real_metrics, public.segment_mentions to service_role;
grant select on public.editor_picks, public.korea_picks, public.korea_pick_items to anon, authenticated;

-- profiles: 본인 것 읽기만. 수정은 서버를 거친다 (직접 열면 스스로 is_admin 을 켤 수 있다)
grant select on public.profiles to authenticated;
create policy profiles_self_read on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));

-- 코리아픽: 발행된 것만 공개
create policy korea_picks_public_read on public.korea_picks for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy korea_pick_items_public_read on public.korea_pick_items for select to anon, authenticated
  using (exists (select 1 from public.korea_picks p where p.id = pick_id));

-- 관리자: 테이블 권한은 authenticated 에 주고 RLS 가 is_admin() 으로 거른다
grant insert, update, delete on public.questions, public.question_topics, public.topics, public.series,
                                public.korea_picks, public.korea_pick_items to authenticated;
grant select, update (status) on public.merge_candidates to authenticated;
grant select, insert, delete on public.banned_words to authenticated;
grant select (display_locked), update (display_name, display_locked) on public.items to authenticated;

create policy questions_admin on public.questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy question_topics_admin on public.question_topics for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy topics_admin on public.topics for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy series_admin on public.series for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy korea_picks_admin on public.korea_picks for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy korea_pick_items_admin on public.korea_pick_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy merge_candidates_admin on public.merge_candidates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy banned_words_admin on public.banned_words for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy items_admin on public.items for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy answers_admin_read on public.answers for select to authenticated
  using ((select public.is_admin()));

-- 함수 권한: 모두 걷고 필요한 것만 준다 (이름·인자가 같은 기존 함수는 권한이 그대로 남는다)
revoke all on function public.is_admin()                                      from public, anon, authenticated;
revoke all on function public.assert_admin()                                  from public, anon, authenticated;
revoke all on function public.questions_status_trg()                          from public, anon, authenticated;
revoke all on function public.korea_picks_publish_trg()                       from public, anon, authenticated;
revoke all on function public.sync_question_status()                          from public, anon, authenticated;
revoke all on function public.owned_answers(uuid)                             from public, anon, authenticated;
revoke all on function public.link_device(uuid, uuid)                         from public, anon, authenticated;
revoke all on function public.withdraw_member(uuid, boolean)                  from public, anon, authenticated;
revoke all on function public.clean_items(text[], int)                        from public, anon, authenticated;
revoke all on function public.write_answer_items(uuid, bigint, text[])        from public, anon, authenticated;
revoke all on function public.admin_save_editor_pick(bigint, text[], text)    from public, anon, authenticated;
revoke all on function public.admin_set_answer_hidden(uuid, boolean)          from public, anon, authenticated;
revoke all on function public.admin_import_questions(jsonb)                   from public, anon, authenticated;
revoke all on function public.admin_report_queue(int)                         from public, anon, authenticated;
revoke all on function public.admin_real_metrics(int)                         from public, anon, authenticated;

grant execute on function public.is_admin()                                   to authenticated, service_role;
grant execute on function public.sync_question_status()                       to service_role;
grant execute on function public.owned_answers(uuid)                          to service_role;
grant execute on function public.link_device(uuid, uuid)                      to service_role;
grant execute on function public.withdraw_member(uuid, boolean)               to service_role;
grant execute on function public.admin_save_editor_pick(bigint, text[], text) to authenticated;
grant execute on function public.admin_set_answer_hidden(uuid, boolean)       to authenticated;
grant execute on function public.admin_import_questions(jsonb)                to authenticated;
grant execute on function public.admin_report_queue(int)                      to authenticated;
grant execute on function public.admin_real_metrics(int)                      to authenticated;

-- ════════ 20261217000002_pick_images.sql ════════
-- 코리아픽 사진 저장소. 보는 것은 누구나(공개 주소), 올리고 지우는 것은 관리자만.
-- 두 번 실행해도 된다
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('picks', 'picks', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists picks_images_admin on storage.objects;
create policy picks_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'picks' and (select public.is_admin()))
  with check (bucket_id = 'picks' and (select public.is_admin()));

-- ════════ 20261218000001_moderation.sql ════════
-- v3 관리자: 신고 처리·답변 항목 정리(병합) 화면용. 추가만 한다.
-- · answers 에 열 하나(reviewed_at). anon·authenticated 는 열 단위 권한이라 이 열은 보이지 않는다
-- · 함수 셋. 모두 맨 앞에서 assert_admin() 을 부르고, 관리자 세션(authenticated)만 실행할 수 있다
-- · FK·뷰는 바꾸지 않는다 (운영 코드의 묶어 읽기가 깨지지 않게)

-- 운영자가 신고·보류를 처리한 시각. 이 뒤에 새 신고가 오면 다시 목록에 오른다
alter table public.answers add column if not exists reviewed_at timestamptz;

-- 신고·보류 목록. p_state = open(처리할 것) | done(처리한 것). 신고한 기기 ID 는 내보내지 않는다
drop function if exists public.admin_report_queue(int);
create or replace function public.admin_report_queue(p_state text default 'open', p_limit int default 100)
returns table (answer_id uuid, question_id bigint, question_title text, nickname text, note text, items text[],
               source text, is_hidden boolean, is_pending boolean, reports int, reasons text[],
               first_reported_at timestamptz, last_reported_at timestamptz, reviewed_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  with s as (
    select a.*,
           (select count(*)::int from reports r where r.answer_id = a.id) as n,
           (select min(r.created_at) from reports r where r.answer_id = a.id) as first_at,
           (select max(r.created_at) from reports r where r.answer_id = a.id) as last_at
    from answers a
    where a.is_pending or a.report_count > 0
  )
  select s.id, s.question_id, q.title, s.nickname, s.note,
         array(select ai.raw_text from answer_items ai where ai.answer_id = s.id order by ai.position),
         s.source, s.is_hidden, s.is_pending, s.n,
         array(select distinct r.reason from reports r where r.answer_id = s.id and r.reason is not null),
         s.first_at, s.last_at, s.reviewed_at, s.created_at
  from s join questions q on q.id = s.question_id
  where case when p_state = 'done'
             then s.reviewed_at is not null and not s.is_pending and (s.last_at is null or s.last_at <= s.reviewed_at)
             else s.is_pending or s.reviewed_at is null or s.last_at > s.reviewed_at end
  order by case when p_state = 'done' then s.reviewed_at end desc nulls last,
           s.is_hidden desc, s.is_pending desc, s.n desc, s.last_at desc nulls last, s.created_at desc
  limit least(greatest(p_limit, 1), 500);
end $$;

-- 처리: 보이기(p_hidden = false) 또는 숨기기(true). 보류도 풀고, 처리한 시각을 남긴다
create or replace function public.admin_review_answer(p_answer_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  update answers set is_hidden = p_hidden, is_pending = false, reviewed_at = now() where id = p_answer_id;
  if not found then raise exception 'answer_not_found'; end if;
  perform refresh_display_name(item_id) from answer_items where answer_id = p_answer_id;
end $$;

-- 병합 후보(검토 전). 이미 합쳐진 항목은 남은 항목(item_root)으로 보여 주고, 같은 항목이 된 쌍·답이 없는 항목은 뺀다.
-- keep_a = 승인하면 a 가 남는지 (merge_candidates_decide 와 같은 규칙: 언급 많은 쪽, 같으면 먼저 생긴 쪽)
create or replace function public.admin_merge_queue(p_limit int default 100)
returns table (id bigint, question_id bigint, question_title text, question_closed boolean, similarity real, created_at timestamptz,
               a_id bigint, a_name text, a_mentions int, a_spellings text[],
               b_id bigint, b_name text, b_mentions int, b_spellings text[], keep_a boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  with c as (
    select mc.id, mc.question_id, mc.similarity, mc.created_at, item_root(mc.item_a) as ra, item_root(mc.item_b) as rb
    from merge_candidates mc
    where mc.status = 'pending'
  ), n as (
    select c.*,
           (select count(*)::int from answer_items x where x.item_id = c.ra) as ta,
           (select count(*)::int from answer_items x where x.item_id = c.rb) as tb
    from c
    where c.ra is not null and c.rb is not null and c.ra <> c.rb
  ), v as (
    select n.*,
           (select count(*)::int from answer_items x join answers a on a.id = x.answer_id
             where x.item_id = n.ra and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null) as ma,
           (select count(*)::int from answer_items x join answers a on a.id = x.answer_id
             where x.item_id = n.rb and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null) as mb
    from n
    where n.ta > 0 and n.tb > 0
  )
  select v.id, v.question_id, q.title, q.closes_at <= now(), v.similarity, v.created_at,
         v.ra, ia.display_name, v.ma,
         array(select t.s from (select btrim(x.raw_text) as s, count(*) as k from answer_items x where x.item_id = v.ra
                                group by 1 order by 2 desc, 1 limit 4) t),
         v.rb, ib.display_name, v.mb,
         array(select t.s from (select btrim(x.raw_text) as s, count(*) as k from answer_items x where x.item_id = v.rb
                                group by 1 order by 2 desc, 1 limit 4) t),
         v.ta > v.tb or (v.ta = v.tb and v.ra < v.rb)
  from v
  join questions q on q.id = v.question_id
  join items ia on ia.id = v.ra
  join items ib on ib.id = v.rb
  order by v.ma + v.mb desc, v.similarity desc, v.created_at
  limit least(greatest(p_limit, 1), 500);
end $$;

revoke all on function public.admin_report_queue(text, int)       from public, anon, authenticated;
revoke all on function public.admin_review_answer(uuid, boolean)   from public, anon, authenticated;
revoke all on function public.admin_merge_queue(int)               from public, anon, authenticated;
grant execute on function public.admin_report_queue(text, int)     to authenticated;
grant execute on function public.admin_review_answer(uuid, boolean) to authenticated;
grant execute on function public.admin_merge_queue(int)            to authenticated;

-- ════════ seed_base.sql ════════
-- 기초 데이터: 주제 21개 + 금칙어 + 카테고리 확인. dev·prod 모두에 넣는다 (가짜 질문·답은 여기에 넣지 않는다).
-- 여러 번 실행해도 된다. prod(public)는 이 파일, dev(beta)는 supabase/beta/beta_seed_base.sql 을 실행한다.
begin;

-- 카테고리 5개는 표가 아니라 DB 타입(category)이라 마이그레이션이 만든다. 여기서는 빠진 것이 없는지만 확인한다.
-- 화면 이름(추억과 취향 등)은 src/lib/categories.ts 에 있다.
do $$ begin
  if enum_range(null::public.category)::text[] <> array['memory', 'food', 'daily', 'shop', 'hobby'] then
    raise exception '카테고리 5개가 맞지 않아요: %', enum_range(null::public.category);
  end if;
end $$;

-- 주제: 위 21개는 docs/handoff/questions-100-draft.csv 의 topics 열에 나오는 이름과 같아야 한다
insert into public.topics (slug, name) values
  ('travel', '여행'),
  ('winter', '겨울'),
  ('music', '음악'),
  ('year-end', '연말·새해'),
  ('food', '음식'),
  ('household', '생활용품'),
  ('noodle-snack', '라면·분식'),
  ('daily', '일상'),
  ('dessert', '간식·디저트'),
  ('screen', '영화·드라마'),
  ('buy', '내돈내산'),
  ('drink', '커피·음료'),
  ('gift', '선물'),
  ('memory', '추억'),
  ('show', '공연·전시'),
  ('delivery-night', '배달·야식'),
  ('seasonal', '계절'),
  ('hobby', '취미'),
  ('book', '책'),
  ('beauty', '뷰티'),
  ('holiday', '명절'),
  -- 100개 초안에는 없지만 여러 분야의 질문을 만들 때 쓴다
  ('sports', '운동·스포츠'),
  ('game', '게임'),
  ('fashion', '패션'),
  ('pet', '반려동물'),
  ('webtoon', '웹툰·만화'),
  ('tech', '앱·디지털'),
  ('wellness', '건강·휴식'),
  ('people', '친구·가족'),
  ('work-study', '일·공부'),
  ('local', '동네·맛집'),
  ('home', '집·인테리어'),
  ('money', '돈·절약')
on conflict (slug) do update set name = excluded.name;

insert into public.banned_words (word) values
  ('씨발'), ('시발'), ('ㅅㅂ'), ('병신'), ('ㅂㅅ'), ('좆'), ('개새끼'), ('새끼'), ('지랄'),
  ('미친놈'), ('미친년'), ('니미'), ('느금'), ('엠창'), ('fuck'), ('shit')
on conflict do nothing;

commit;


notify pgrst, 'reload schema';
commit;
