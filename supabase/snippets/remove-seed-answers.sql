-- 출시 전에 실행: 개발용 시드 답변(가짜 데이터)을 지운다. 질문은 남긴다.
-- Supabase 대시보드 > SQL Editor 에서 실행.
-- 실제 시드 답변(지인 10~20명)을 받기 시작한 뒤에는 실행하지 말 것.
begin;
delete from public.answers where ip_hash is null and created_at < '2026-12-04';
delete from public.items i where not exists (select 1 from public.answer_items ai where ai.item_id = i.id);
commit;
