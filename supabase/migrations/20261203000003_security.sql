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
