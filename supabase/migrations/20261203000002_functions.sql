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
