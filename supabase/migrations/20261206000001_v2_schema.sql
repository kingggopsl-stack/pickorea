-- v2 스키마: 기존 테이블은 그대로 두고 더한다 (docs/pickorea-v2-local-handoff.md §2).
-- 기존 데이터를 지우지 않는다. v1 코드(main 배포)가 이 스키마 위에서도 그대로 돌아가야 한다.

create extension if not exists pg_trgm with schema extensions;

-- 기기: 로그인 없는 참여 신원. 닉네임은 기기당 1개, 미설정이면 자동 이름(픽커 + 숫자 4자리)
create table public.devices (
  device_id       uuid primary key,
  nickname        text not null default ('픽커 ' || lpad((floor(random() * 10000))::int::text, 4, '0'))
                  check (char_length(nickname) between 2 and 12),
  nickname_custom boolean not null default false,   -- 사용자가 직접 정한 이름인지
  variant         text check (variant in ('A', 'C')),  -- A/B 베타 화면 배정값 (한 번 정하면 안 바뀜)
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now()
);

-- 주제·시리즈 (운영자가 대시보드에서 입력)
create table public.topics (
  id   bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 20)
);

create table public.series (
  id      bigint generated always as identity primary key,
  name    text not null check (char_length(name) between 1 and 20),  -- 예: '월요 추억픽'
  weekday smallint check (weekday between 0 and 6)                   -- 0 = 일요일
);

alter table public.questions
  add column topic_id     bigint references public.topics on delete set null,
  add column series_id    bigint references public.series on delete set null,
  add column qtype        text not null default 'taste' check (qtype in ('daily', 'taste', 'brand', 'season')),
  add column is_sponsored boolean not null default false,
  add column cover_url    text;  -- C안 티켓 커버. 비면 카테고리 기본 캡슐 그래픽

-- 항목: 병합된 항목은 지우지 않고 어디로 합쳐졌는지 남긴다
alter table public.items
  add column merged_into bigint references public.items on delete set null;
create index items_normalized_trgm_idx on public.items using gin (normalized extensions.gin_trgm_ops);
create index item_aliases_normalized_trgm_idx on public.item_aliases using gin (normalized extensions.gin_trgm_ops);
create index items_question_normalized_idx on public.items (question_id, normalized) where merged_into is null;

-- 답변: nickname 은 표시용 스냅샷(devices.nickname 을 등록 때 복사), item_count 추가
alter table public.answers
  add column item_count smallint not null default 0;
create index answers_device_created_idx on public.answers (device_id, created_at);

-- 신고: 생성 24시간이 지난 기기의 신고만 자동 숨김에 센다
alter table public.reports
  add column device_age_ok boolean not null default true;

-- 병합 검토 목록: 새 항목이 생길 때 비슷한 항목을 자동으로 쌓는다.
-- 운영자가 대시보드에서 status 를 merged 로 바꾸면 트리거가 병합한다 (kept = 따로 둠)
create table public.merge_candidates (
  id          bigint generated always as identity primary key,
  question_id bigint not null references public.questions on delete cascade,
  item_a      bigint not null references public.items on delete cascade,  -- 보통 새로 생긴 항목
  item_b      bigint not null references public.items on delete cascade,  -- 비슷한 기존 항목
  similarity  real not null,
  status      text not null default 'pending' check (status in ('pending', 'merged', 'kept')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  check (item_a <> item_b)
);
create unique index merge_candidates_pair_idx
  on public.merge_candidates (least(item_a, item_b), greatest(item_a, item_b));
create index merge_candidates_pending_idx on public.merge_candidates (question_id, created_at) where status = 'pending';
