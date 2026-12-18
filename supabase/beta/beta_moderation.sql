-- 신고·병합 관리자 화면 (자동 생성: node supabase/beta/build.mjs). dev DB 의 beta 스키마에 한 번 실행.
-- 한 트랜잭션이라 중간에 실패하면 아무것도 바뀌지 않는다. 기존 행은 지우지 않는다
begin;
set local lock_timeout = '5s';

-- v3 관리자: 신고 처리·답변 항목 정리(병합) 화면용. 추가만 한다.
-- · answers 에 열 하나(reviewed_at). anon·authenticated 는 열 단위 권한이라 이 열은 보이지 않는다
-- · 함수 셋. 모두 맨 앞에서 assert_admin() 을 부르고, 관리자 세션(authenticated)만 실행할 수 있다
-- · FK·뷰는 바꾸지 않는다 (운영 코드의 묶어 읽기가 깨지지 않게)

-- 운영자가 신고·보류를 처리한 시각. 이 뒤에 새 신고가 오면 다시 목록에 오른다
alter table beta.answers add column if not exists reviewed_at timestamptz;

-- 신고·보류 목록. p_state = open(처리할 것) | done(처리한 것). 신고한 기기 ID 는 내보내지 않는다
drop function if exists beta.admin_report_queue(int);
create or replace function beta.admin_report_queue(p_state text default 'open', p_limit int default 100)
returns table (answer_id uuid, question_id bigint, question_title text, nickname text, note text, items text[],
               source text, is_hidden boolean, is_pending boolean, reports int, reasons text[],
               first_reported_at timestamptz, last_reported_at timestamptz, reviewed_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = beta as $$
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
create or replace function beta.admin_review_answer(p_answer_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = beta as $$
begin
  perform assert_admin();
  update answers set is_hidden = p_hidden, is_pending = false, reviewed_at = now() where id = p_answer_id;
  if not found then raise exception 'answer_not_found'; end if;
  perform refresh_display_name(item_id) from answer_items where answer_id = p_answer_id;
end $$;

-- 병합 후보(검토 전). 이미 합쳐진 항목은 남은 항목(item_root)으로 보여 주고, 같은 항목이 된 쌍·답이 없는 항목은 뺀다.
-- keep_a = 승인하면 a 가 남는지 (merge_candidates_decide 와 같은 규칙: 언급 많은 쪽, 같으면 먼저 생긴 쪽)
create or replace function beta.admin_merge_queue(p_limit int default 100)
returns table (id bigint, question_id bigint, question_title text, question_closed boolean, similarity real, created_at timestamptz,
               a_id bigint, a_name text, a_mentions int, a_spellings text[],
               b_id bigint, b_name text, b_mentions int, b_spellings text[], keep_a boolean)
language plpgsql stable security definer set search_path = beta as $$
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

revoke all on function beta.admin_report_queue(text, int)       from public, anon, authenticated;
revoke all on function beta.admin_review_answer(uuid, boolean)   from public, anon, authenticated;
revoke all on function beta.admin_merge_queue(int)               from public, anon, authenticated;
grant execute on function beta.admin_report_queue(text, int)     to authenticated;
grant execute on function beta.admin_review_answer(uuid, boolean) to authenticated;
grant execute on function beta.admin_merge_queue(int)            to authenticated;


notify pgrst, 'reload schema';
commit;
