-- 가짜 데이터 (개발 전용). prod 에는 절대 넣지 않는다. 주제·금칙어는 seed_base.sql 에 있다.
-- 직접 실행하면 멈춘다. scripts/seed-dev.mjs 가 환경을 확인한 뒤 같은 연결에서 아래 값을 켜고 실행한다.
do $$ begin
  if coalesce(current_setting('pickorea.allow_fake_seed', true), '') <> 'dev' then
    raise exception '가짜 데이터 시드는 scripts/seed-dev.mjs 로만 실행해요';
  end if;
end $$;

-- 질문 20개: 진행 중 6개, 마감 2개, 예약 12개. 카테고리 비중 30/30/20/15/5 (spec §10)

insert into public.questions (category, title, description, placeholder, item_noun, opens_at, closes_at) values
-- 진행 중 (opens_at 이 가장 최근인 것이 '오늘의 질문')
('memory', '나의 인생 플레이리스트는?',          '힘들 때마다 돌아가는 곡, 최대 5곡까지 적어주세요', '곡 제목 - 가수', '곡',   now() - interval '1 hour',  now() + interval '6 days 23 hours'),
('food',   '비 오는 날 무조건 생각나는 음식은?',  '비 소리만 들려도 떠오르는 메뉴',                   '예: 김치전',     '음식', now() - interval '1 day',   now() + interval '6 days'),
('shop',   '내돈내산 후회 없는 생활 꿀템은?',     '직접 사서 써본 것만 적어주세요',                   '예: 무선 청소기', '물건', now() - interval '2 days',  now() + interval '5 days'),
('daily',  '쉬는 날 꼭 하는 일은?',               '쉬는 날 루틴을 알려주세요',                        '예: 늦잠',       '일',   now() - interval '3 days',  now() + interval '4 days'),
('hobby',  '다시 가고 싶은 국내 여행지는?',        '또 가고 싶은 곳을 적어주세요',                     '예: 제주 우도',  '여행지', now() - interval '4 days', now() + interval '3 days'),
('memory', '학창 시절 가장 많이 들은 노래는?',     '그때 이어폰에서 나오던 곡',                        '곡 제목 - 가수', '곡',   now() - interval '5 days',  now() + interval '2 days'),
-- 마감 (구경·TOP 조회만 가능)
('food',   '편의점에서 꼭 사는 것은?',             null, '예: 삼각김밥', '음식', now() - interval '10 days', now() - interval '3 days'),
('daily',  '스트레스 받을 때 하는 일은?',          null, '예: 산책',     '일',   now() - interval '9 days',  now() - interval '2 days'),
-- 예약 (opens_at 이 미래라 아직 안 보임)
('memory', '인생 영화는?',                         null, '영화 제목',      '영화', now() + interval '1 day',  now() + interval '8 days'),
('food',   '야식으로 제일 자주 먹는 것은?',         null, '예: 치킨',       '음식', now() + interval '2 days', now() + interval '9 days'),
('memory', '여러 번 다시 본 드라마는?',             null, '드라마 제목',    '드라마', now() + interval '3 days', now() + interval '10 days'),
('food',   '해장할 때 먹는 음식은?',                null, '예: 콩나물국밥', '음식', now() + interval '4 days', now() + interval '11 days'),
('daily',  '출근길에 꼭 하는 일은?',                null, '예: 커피 사기',  '일',   now() + interval '5 days', now() + interval '12 days'),
('shop',   '자꾸 재구매하는 화장품은?',             null, '제품 이름',      '제품', now() + interval '6 days', now() + interval '13 days'),
('memory', '추천하고 싶은 책은?',                   null, '책 제목 - 저자', '책',   now() + interval '7 days', now() + interval '14 days'),
('food',   '최애 라면은?',                          null, '예: 신라면',     '라면', now() + interval '8 days', now() + interval '15 days'),
('daily',  '잠 안 올 때 하는 일은?',                null, '예: 유튜브 보기', '일',  now() + interval '9 days', now() + interval '16 days'),
('shop',   '선물로 받고 싶은 것은?',                null, '예: 향수',       '물건', now() + interval '10 days', now() + interval '17 days'),
('memory', '노래방 18번은?',                        null, '곡 제목 - 가수', '곡',   now() + interval '11 days', now() + interval '18 days'),
('food',   '여름에 꼭 먹는 것은?',                  null, '예: 냉면',       '음식', now() + interval '12 days', now() + interval '19 days');


-- 시드 답변: submit_answer 를 그대로 써서 표기 통일·집계 경로까지 함께 검증
do $$
declare
  seeds jsonb := '[
    {"title": "나의 인생 플레이리스트는?", "n": 64, "pool": [
      "너의 의미 - 산울림", "너의 의미 - 산울림", "너의 의미 - 산울림", "너의의미-산울림", "너의 의미 (산울림)",
      "밤편지 - 아이유", "밤편지 - 아이유", "밤편지 - 아이유", "밤편지-아이유",
      "사건의 지평선 - 윤하", "사건의 지평선 - 윤하", "사건의 지평선 - 윤하",
      "Ditto - NewJeans", "ditto - newjeans", "소주 한 잔 - 임창정", "소주 한 잔 - 임창정",
      "그대에게 - 신해철", "거리에서 - 성시경", "봄날 - 방탄소년단", "질풍가도 - 유현상",
      "Hype Boy - NewJeans", "좋은 날 - 아이유", "취중진담 - 전람회", "걱정말아요 그대 - 이적"]},
    {"title": "비 오는 날 무조건 생각나는 음식은?", "n": 36, "pool": [
      "김치전", "김치전", "김치전", "파전", "파전", "해물파전", "짬뽕", "짬뽕", "칼국수", "칼국수",
      "수제비", "막걸리", "라면", "부대찌개", "감자전", "닭볶음탕"]},
    {"title": "다시 가고 싶은 국내 여행지는?", "n": 28, "pool": [
      "제주 우도", "제주 우도", "제주우도", "강릉 안목해변", "강릉 안목해변", "부산 해운대", "경주",
      "경주", "여수 밤바다", "전주 한옥마을", "통영", "속초", "남해 독일마을"]},
    {"title": "쉬는 날 꼭 하는 일은?", "n": 15, "pool": [
      "늦잠", "늦잠", "늦잠", "산책", "넷플릭스 보기", "넷플릭스 보기", "청소", "빨래", "카페 가기",
      "운동", "낮잠", "배달 음식 시키기"]},
    {"title": "내돈내산 후회 없는 생활 꿀템은?", "n": 8, "pool": [
      "무선 청소기", "식기세척기", "건조기", "전동 칫솔", "로봇청소기", "에어프라이어", "음식물 처리기"]},
    {"title": "편의점에서 꼭 사는 것은?", "n": 22, "pool": [
      "삼각김밥", "삼각김밥", "바나나우유", "바나나우유", "컵라면", "컵라면", "도시락", "아이스크림", "맥주"]}
  ]';
  nicks text[] := array['해삐니스','generative','밤산책러','오늘도맑음','감자칩','라떼한잔','고양이집사',
                        '여름밤','파란하늘','도토리','새벽세시','초코송이','봄비','달빛','민트초코','꿈꾸는곰'];
  notes text[] := array['마음이 힘들 때마다 돌아가는 곡들', '퇴근길 지하철 고정', null, null, '이건 진짜예요',
                        null, '매번 고민 없이 이거', null];
  s jsonb; qid bigint; qopen timestamptz; qclose timestamptz; pool text[]; picks text[];
  i int; k int; res jsonb; was_closed boolean;
begin
  perform setseed(0.42);
  for s in select * from jsonb_array_elements(seeds) loop
    select id, opens_at, closes_at into qid, qopen, qclose from public.questions where title = s->>'title';
    pool := array(select jsonb_array_elements_text(s->'pool'));
    -- 마감된 질문도 시드를 넣을 수 있게 잠시 연다
    was_closed := qclose <= now();
    if was_closed then update public.questions set closes_at = now() + interval '1 hour' where id = qid; end if;

    for i in 1 .. (s->>'n')::int loop
      k := 1 + floor(random() * 5)::int;  -- 항목 1~5개
      picks := array(select pool[1 + floor(random() * cardinality(pool))::int] from generate_series(1, k));
      res := public.submit_answer(qid, gen_random_uuid(), null,
                                  nicks[1 + floor(random() * cardinality(nicks))::int],
                                  picks, notes[1 + floor(random() * cardinality(notes))::int]);
      -- 답변 시각을 질문 공개 기간 안으로 흩어 놓는다
      update public.answers
      set created_at = qopen + (least(now(), qclose) - qopen) * random(),
          updated_at = created_at,
          like_count = floor(random() * 30)::int
      where id = (res->>'answer_id')::uuid;
    end loop;

    if was_closed then update public.questions set closes_at = qclose where id = qid; end if;
  end loop;
end $$;

-- v2: 주제·시리즈 (Q-05) 와 질문 유형
insert into public.topics (slug, name) values
  ('music', '음악'), ('food', '음식'), ('travel', '여행'), ('routine', '일상 루틴'), ('items', '살림템')
on conflict (slug) do nothing;
insert into public.series (name, weekday) values
  ('월요 추억픽', 1), ('수요 맛픽', 3), ('금요 소비픽', 5);

update public.questions q set
  topic_id = (select id from public.topics t where t.slug = case
      when q.title ~ '노래|플레이리스트|18번' then 'music'
      when q.category = 'food' then 'food'
      when q.category = 'hobby' then 'travel'
      when q.category = 'shop' then 'items'
      when q.category = 'daily' then 'routine' end),
  series_id = (select id from public.series s where s.name = case q.category
      when 'memory' then '월요 추억픽' when 'food' then '수요 맛픽' when 'shop' then '금요 소비픽' end),
  qtype = case q.category when 'shop' then 'brand' when 'daily' then 'daily' else 'taste' end;
