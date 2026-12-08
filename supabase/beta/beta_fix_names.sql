-- 순위 표시 이름 고정 (운영 beta, SQL Editor 에서 실행). 손으로 쓴 파일, build.mjs 와 무관.
-- display_locked = true 면 "가장 많이 쓰인 표기" 자동 맞춤에서 빠진다. 다시 자동으로 돌리려면 false 로.
-- 2026-12-08: '나의 인생 플레이리스트는?' 의 소문자 'ditto - newjeans'(11표) → 공식 표기 'Ditto - NewJeans'(6표)
begin;
update beta.items
   set display_name = 'Ditto - NewJeans', display_locked = true
 where id = 4 and lower(display_name) = 'ditto - newjeans';
commit;
-- 확인: select id, display_name, display_locked from beta.items where id = 4;
