-- v2.3: 오늘의 질문 지정, 질문–주제 다대다, 실시간 참여 줄, 오늘 답변 수, 많이 찾는 키워드.
-- 모두 추가만 한다 (기존 테이블·함수는 그대로).

-- 오늘의 질문: 운영자가 날짜를 넣으면 그날(한국 시간) 캐러셀 첫 장이 된다. 없으면 가장 최근에 열린 질문
alter table public.questions add column if not exists featured_on date;
create index if not exists questions_featured_idx on public.questions (featured_on) where featured_on is not null;

-- 24시간·48시간·오늘 답변 수
create index if not exists answers_question_created_idx on public.answers (question_id, created_at);

-- 질문–주제 다대다 (질문당 1~3개). questions.topic_id 는 대표 주제로 남긴다
create table if not exists public.question_topics (
  question_id bigint not null references public.questions on delete cascade,
  topic_id    bigint not null references public.topics on delete cascade,
  primary key (question_id, topic_id)
);
create index if not exists question_topics_topic_idx on public.question_topics (topic_id);
insert into public.question_topics (question_id, topic_id)
  select id, topic_id from public.questions where topic_id is not null
  on conflict do nothing;

alter table public.question_topics enable row level security;
grant select on public.question_topics to anon, authenticated;
grant all on public.question_topics to service_role;
drop policy if exists question_topics_public_read on public.question_topics;
create policy question_topics_public_read on public.question_topics for select to anon, authenticated using (true);

-- 한국 시간 오늘 0시
create or replace function public.kst_today_start()
returns timestamptz
language sql stable set search_path = public as $$
  select (date_trunc('day', now() at time zone 'Asia/Seoul')) at time zone 'Asia/Seoul'
$$;

-- 실시간 참여 줄: 최근 1시간 안에 답한 기기 수 + 오늘 답변 수 (기기 id 는 내보내지 않는다)
create or replace function public.live_stats()
returns table (active_1h int, answers_today int)
language sql stable security definer set search_path = public as $$
  select
    (select count(distinct device_id)::int from answers
      where created_at > now() - interval '1 hour' and not is_hidden),
    (select count(*)::int from answers
      where created_at >= kst_today_start() and not is_hidden and not is_pending)
$$;

-- 지금 인기의 "+n 오늘": 질문별 오늘(한국 시간) 답변 수
create or replace function public.today_answer_counts()
returns table (question_id bigint, today int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where not a.is_hidden and not a.is_pending and a.created_at >= kst_today_start()
  group by a.question_id
$$;

-- 많이 찾는 키워드: 공개 질문이 있는 주제를 최근 7일 그 주제 질문의 답변 수 순으로
create or replace function public.topic_trends(p_limit int default 10)
returns table (topic_id bigint, slug text, name text, answers_7d int)
language sql stable security definer set search_path = public as $$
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

revoke all on function public.live_stats() from public;
revoke all on function public.today_answer_counts() from public;
revoke all on function public.topic_trends(int) from public;
grant execute on function public.kst_today_start()   to anon, authenticated, service_role;
grant execute on function public.live_stats()        to anon, authenticated, service_role;
grant execute on function public.today_answer_counts() to anon, authenticated, service_role;
grant execute on function public.topic_trends(int)   to anon, authenticated, service_role;
