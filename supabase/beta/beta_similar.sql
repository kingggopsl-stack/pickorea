-- Pickorea 표기 가이드 추가분 (자동 생성: node supabase/beta/build.mjs). 운영 중인 beta 스키마에 한 번 실행.
-- 기존 함수의 이름·인자·반환 열은 그대로라 지금 운영 코드에 영향 없음. 두 번 실행해도 됨
begin;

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


notify pgrst, 'reload schema';
commit;
