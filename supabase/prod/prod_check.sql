-- pickorea-prod 설치 확인 (읽기만 한다). prod_setup.sql 을 실행한 뒤 SQL Editor 에서 실행.
-- 결과의 ok 열이 모두 true 면 된다
select '질문 0개 (CSV 등록 전)' as check_name, (select count(*) from public.questions) = 0 as ok, (select count(*) from public.questions)::text as value
union all select '실제 답 0개 (가짜 데이터 없음)', (select count(*) from public.answers where source = 'user') = 0, (select count(*) from public.answers where source = 'user')::text
union all select '기기 0개', (select count(*) from public.devices) = 0, (select count(*) from public.devices)::text
union all select '주제 33개', (select count(*) from public.topics) = 33, (select count(*) from public.topics)::text
union all select '금칙어 있음', (select count(*) from public.banned_words) > 0, (select count(*) from public.banned_words)::text
union all select '모든 표에 RLS',
  not exists (select 1 from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  coalesce((select string_agg(c.relname, ', ') from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), '')
union all select '방문자는 쓰기·관리자 함수를 못 부름',
  not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
              and p.proname ~ '^(submit_answer|toggle_like|report_answer|delete_answer|link_device|withdraw_member|merge_items|admin_)'),
  ''
union all select '관리자 함수 있음', (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('admin_import_questions', 'admin_merge_queue', 'admin_review_answer', 'admin_report_queue')) = 4, ''
union all select '사진 저장소 picks', exists (select 1 from storage.buckets where id = 'picks'), '';
