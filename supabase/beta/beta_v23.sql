-- Pickorea v2.3 추가분 (자동 생성: node supabase/beta/build.mjs). 운영 중인 beta 스키마에 한 번 실행.
-- 추가만 한다: questions.featured_on, question_topics, 인덱스, live_stats/today_answer_counts/topic_trends, 주제 태그
begin;

-- v2.3: 오늘의 질문 지정, 질문–주제 다대다, 실시간 참여 줄, 오늘 답변 수, 많이 찾는 키워드.
-- 모두 추가만 한다 (기존 테이블·함수는 그대로).

-- 오늘의 질문: 운영자가 날짜를 넣으면 그날(한국 시간) 캐러셀 첫 장이 된다. 없으면 가장 최근에 열린 질문
alter table beta.questions add column if not exists featured_on date;
create index if not exists questions_featured_idx on beta.questions (featured_on) where featured_on is not null;

-- 24시간·48시간·오늘 답변 수
create index if not exists answers_question_created_idx on beta.answers (question_id, created_at);

-- 질문–주제 다대다 (질문당 1~3개). questions.topic_id 는 대표 주제로 남긴다
create table if not exists beta.question_topics (
  question_id bigint not null references beta.questions on delete cascade,
  topic_id    bigint not null references beta.topics on delete cascade,
  primary key (question_id, topic_id)
);
create index if not exists question_topics_topic_idx on beta.question_topics (topic_id);
insert into beta.question_topics (question_id, topic_id)
  select id, topic_id from beta.questions where topic_id is not null
  on conflict do nothing;

alter table beta.question_topics enable row level security;
grant select on beta.question_topics to anon, authenticated;
grant all on beta.question_topics to service_role;
drop policy if exists question_topics_public_read on beta.question_topics;
create policy question_topics_public_read on beta.question_topics for select to anon, authenticated using (true);

-- 한국 시간 오늘 0시
create or replace function beta.kst_today_start()
returns timestamptz
language sql stable set search_path = beta as $$
  select (date_trunc('day', now() at time zone 'Asia/Seoul')) at time zone 'Asia/Seoul'
$$;

-- 실시간 참여 줄: 최근 1시간 안에 답한 기기 수 + 오늘 답변 수 (기기 id 는 내보내지 않는다)
create or replace function beta.live_stats()
returns table (active_1h int, answers_today int)
language sql stable security definer set search_path = beta as $$
  select
    (select count(distinct device_id)::int from answers
      where created_at > now() - interval '1 hour' and not is_hidden),
    (select count(*)::int from answers
      where created_at >= kst_today_start() and not is_hidden and not is_pending)
$$;

-- 지금 인기의 "+n 오늘": 질문별 오늘(한국 시간) 답변 수
create or replace function beta.today_answer_counts()
returns table (question_id bigint, today int)
language sql stable security definer set search_path = beta as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where not a.is_hidden and not a.is_pending and a.created_at >= kst_today_start()
  group by a.question_id
$$;

-- 많이 찾는 키워드: 공개 질문이 있는 주제를 최근 7일 그 주제 질문의 답변 수 순으로
create or replace function beta.topic_trends(p_limit int default 10)
returns table (topic_id bigint, slug text, name text, answers_7d int)
language sql stable security definer set search_path = beta as $$
  select t.id, t.slug, t.name,
         coalesce((select count(*)::int from answers a
                    join question_topics qt2 on qt2.question_id = a.question_id and qt2.topic_id = t.id
                   where a.created_at > now() - interval '7 days' and not a.is_hidden and not a.is_pending), 0)
  from topics t
  where exists (select 1 from question_topics qt join questions q on q.id = qt.question_id
                 where qt.topic_id = t.id and q.is_published and q.opens_at <= now())
  order by 4 desc, t.name
  limit least(greatest(p_limit, 1), 30)
$$;

revoke all on function beta.live_stats() from public;
revoke all on function beta.today_answer_counts() from public;
revoke all on function beta.topic_trends(int) from public;
grant execute on function beta.kst_today_start()   to anon, authenticated, service_role;
grant execute on function beta.live_stats()        to anon, authenticated, service_role;
grant execute on function beta.today_answer_counts() to anon, authenticated, service_role;
grant execute on function beta.topic_trends(int)   to anon, authenticated, service_role;


-- v2.3 주제 태그 (많이 찾는 키워드). 이미 있는 주제는 이름만 맞춘다
insert into beta.topics (slug, name) values ('music', '음악') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('food', '음식') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('travel', '여행') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('routine', '일상루틴') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('items', '생활꿀템') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('buy', '내돈내산') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('late-night', '야식') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('rainy', '비오는날') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('drama', '다시보고싶은드라마') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('cvs', '편의점') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('stress', '스트레스해소') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('karaoke', '노래방') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('book', '책추천') on conflict (slug) do update set name = excluded.name;
insert into beta.topics (slug, name) values ('school', '학창시절') on conflict (slug) do update set name = excluded.name;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'music' and qq.title in ('나의 인생 플레이리스트는?', '학창 시절 가장 많이 들은 노래는?', '노래방 18번은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'food' and qq.title in ('비 오는 날 무조건 생각나는 음식은?', '해장할 때 먹는 음식은?', '여름에 꼭 먹는 것은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'travel' and qq.title in ('다시 가고 싶은 국내 여행지는?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'routine' and qq.title in ('쉬는 날 꼭 하는 일은?', '출근길에 꼭 하는 일은?', '잠 안 올 때 하는 일은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'items' and qq.title in ('내돈내산 후회 없는 생활 꿀템은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'buy' and qq.title in ('내돈내산 후회 없는 생활 꿀템은?', '자꾸 재구매하는 화장품은?', '선물로 받고 싶은 것은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'late-night' and qq.title in ('야식으로 제일 자주 먹는 것은?', '최애 라면은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'rainy' and qq.title in ('비 오는 날 무조건 생각나는 음식은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'drama' and qq.title in ('여러 번 다시 본 드라마는?', '인생 영화는?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'cvs' and qq.title in ('편의점에서 꼭 사는 것은?', '최애 라면은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'stress' and qq.title in ('스트레스 받을 때 하는 일은?', '잠 안 올 때 하는 일은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'karaoke' and qq.title in ('노래방 18번은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'book' and qq.title in ('추천하고 싶은 책은?')
  on conflict do nothing;
insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = 'school' and qq.title in ('학창 시절 가장 많이 들은 노래는?')
  on conflict do nothing;
-- 대표 주제(questions.topic_id)가 비어 있으면 첫 주제로
update beta.questions qq set topic_id = (select min(topic_id) from beta.question_topics qt where qt.question_id = qq.id)
  where qq.topic_id is null;


notify pgrst, 'reload schema';
commit;
