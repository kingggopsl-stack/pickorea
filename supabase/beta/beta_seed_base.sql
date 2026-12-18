-- 자동 생성: node supabase/beta/build.mjs (원본 supabase/seed_base.sql)
-- 기초 데이터: 주제 21개 + 금칙어 + 카테고리 확인. dev·prod 모두에 넣는다 (가짜 질문·답은 여기에 넣지 않는다).
-- 여러 번 실행해도 된다. prod 는 supabase/prod/prod_setup.sql, dev(beta)는 supabase/beta/beta_seed_base.sql 을 실행한다.
begin;

-- 카테고리 5개는 표가 아니라 DB 타입(category)이라 마이그레이션이 만든다. 여기서는 빠진 것이 없는지만 확인한다.
-- 화면 이름(추억과 취향 등)은 src/lib/categories.ts 에 있다.
do $$ begin
  if enum_range(null::beta.category)::text[] <> array['memory', 'food', 'daily', 'shop', 'hobby'] then
    raise exception '카테고리 5개가 맞지 않아요: %', enum_range(null::beta.category);
  end if;
end $$;

-- 주제: 위 21개는 docs/handoff/questions-100-draft.csv 의 topics 열에 나오는 이름과 같아야 한다
insert into beta.topics (slug, name) values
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

insert into beta.banned_words (word) values
  ('씨발'), ('시발'), ('ㅅㅂ'), ('병신'), ('ㅂㅅ'), ('좆'), ('개새끼'), ('새끼'), ('지랄'),
  ('미친놈'), ('미친년'), ('니미'), ('느금'), ('엠창'), ('fuck'), ('shit')
on conflict do nothing;

commit;
