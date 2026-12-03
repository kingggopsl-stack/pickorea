-- Pickorea 스키마: 테이블 7개 (questions, answers, answer_items, items, item_aliases, likes, reports)
-- + 운영용 banned_words. 규칙의 근거는 docs/spec.md Part 1 §6.

create extension if not exists pgcrypto;

create type public.category as enum ('memory', 'food', 'daily', 'shop', 'hobby');

-- 질문: 운영자만 발행 (Supabase 대시보드)
create table public.questions (
  id           bigint generated always as identity primary key,
  category     public.category not null,
  title        text not null check (char_length(title) between 2 and 80),
  description  text check (description is null or char_length(description) <= 120),
  placeholder  text,                                  -- 입력칸 힌트. 예: '곡 제목 - 가수'
  item_noun    text not null default '항목',            -- '곡', '음식' → "최대 5곡", "많이 언급된 곡"
  max_items    smallint not null default 5 check (max_items between 1 and 10),
  opens_at     timestamptz not null default now(),
  closes_at    timestamptz not null default now() + interval '7 days',
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  check (closes_at > opens_at)
);
create index questions_open_idx on public.questions (opens_at desc) where is_published;

-- 답변: 한 기기당 한 질문에 1개
create table public.answers (
  id           uuid primary key default gen_random_uuid(),
  question_id  bigint not null references public.questions on delete cascade,
  device_id    uuid not null,                         -- 공개 금지 (컬럼 권한으로 막음)
  nickname     text not null check (char_length(nickname) between 2 and 12),
  note         text check (note is null or char_length(note) <= 60),
  ip_hash      text,                                  -- 공개 금지. 30일 후 null
  is_hidden    boolean not null default false,        -- 신고 3건 또는 운영자 숨김
  is_pending   boolean not null default false,        -- 같은 IP 해시 하루 20개 초과 시 보류
  like_count   integer not null default 0,
  report_count integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (question_id, device_id)
);
create index answers_question_created_idx on public.answers (question_id, created_at desc);
create index answers_device_idx on public.answers (device_id);
create index answers_ip_hash_idx on public.answers (ip_hash, created_at) where ip_hash is not null;

-- 항목: 질문별로 따로 관리. 표시명 = 처음 적힌 그대로
create table public.items (
  id           bigint generated always as identity primary key,
  question_id  bigint not null references public.questions on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  normalized   text not null,
  created_at   timestamptz not null default now()
);
create index items_question_idx on public.items (question_id);

-- 별칭: 정리값 → 항목. 새 항목은 자기 정리값을 별칭으로 갖는다. 병합은 merge_items()
create table public.item_aliases (
  question_id bigint not null references public.questions on delete cascade,
  normalized  text not null,
  item_id     bigint not null references public.items on delete cascade,
  primary key (question_id, normalized)
);
create index item_aliases_item_idx on public.item_aliases (item_id);

-- 답변 속 항목. 한 답변 안 같은 항목은 1번만 (primary key)
create table public.answer_items (
  answer_id uuid not null references public.answers on delete cascade,
  item_id   bigint not null references public.items on delete cascade,
  raw_text  text not null check (char_length(raw_text) between 1 and 40),  -- 사용자가 쓴 원문
  position  smallint not null,
  primary key (answer_id, item_id)
);
create index answer_items_item_idx on public.answer_items (item_id);

create table public.likes (
  answer_id  uuid not null references public.answers on delete cascade,
  device_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (answer_id, device_id)
);

create table public.reports (
  answer_id  uuid not null references public.answers on delete cascade,
  device_id  uuid not null,
  reason     text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (answer_id, device_id)
);

-- 금칙어 (운영자가 대시보드에서 추가). 공백을 뺀 글자에 포함되면 차단
create table public.banned_words (
  word text primary key check (word = lower(word) and word !~ '\s')
);
