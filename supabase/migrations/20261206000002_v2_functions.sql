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
