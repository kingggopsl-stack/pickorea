// 운영 pickorea 프로젝트 안에 v2 베타용 `beta` 스키마를 만드는 SQL 을 생성한다.
// 실행: node supabase/beta/build.mjs  →  supabase/beta/beta_setup.sql (Supabase SQL Editor 에 붙여 넣어 실행)
//
// - migrations/ 의 v1·v2 파일을 `public` → `beta` 로 바꿔 순서대로 붙인다. 운영 `public` 은 읽기만 한다.
// - v1 스키마를 만든 뒤 운영 데이터(질문·답변·항목·공감·신고·금칙어)를 복사하고, 그다음 v2 이관을 돌린다.
// - supabase db push 는 쓰지 않는다 (public 용 v2 마이그레이션까지 운영에 적용되기 때문).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mig = (f) => readFileSync(path.join(here, "..", "migrations", f), "utf8");

function toBeta(sql) {
  return sql
    .replace(/create extension if not exists pgcrypto;\n/, "")
    .replace(/\bpublic\./g, "beta.")
    .replace(/in schema public\b/g, "in schema beta")
    .replace(/set search_path = public\b/g, "set search_path = beta");
}

const COPY = `
-- ── 운영 데이터 복사 (public → beta). public 은 읽기만 한다 ─────────────
insert into beta.questions (id, category, title, description, placeholder, item_noun, max_items, opens_at, closes_at, is_published, created_at)
  overriding system value
  select id, category::text::beta.category, title, description, placeholder, item_noun, max_items, opens_at, closes_at, is_published, created_at
  from public.questions;
insert into beta.banned_words select * from public.banned_words;
insert into beta.answers (id, question_id, device_id, nickname, note, ip_hash, is_hidden, is_pending, like_count, report_count, created_at, updated_at)
  select id, question_id, device_id, nickname, note, ip_hash, is_hidden, is_pending, like_count, report_count, created_at, updated_at
  from public.answers;
insert into beta.items (id, question_id, display_name, normalized, created_at)
  overriding system value
  select id, question_id, display_name, normalized, created_at from public.items;
insert into beta.item_aliases select question_id, normalized, item_id from public.item_aliases;
insert into beta.answer_items select answer_id, item_id, raw_text, position from public.answer_items;
insert into beta.likes select answer_id, device_id, created_at from public.likes;
insert into beta.reports (answer_id, device_id, reason, created_at) select answer_id, device_id, reason, created_at from public.reports;
select setval(pg_get_serial_sequence('beta.questions', 'id'), coalesce((select max(id) from beta.questions), 0) + 1, false);
select setval(pg_get_serial_sequence('beta.items', 'id'), coalesce((select max(id) from beta.items), 0) + 1, false);
`;

// v2.3 많이 찾는 키워드용 주제 태그 (질문 제목으로 연결, 질문당 1~3개). 운영자가 대시보드에서 바꿔도 된다
const TOPIC_MAP = [
  ["music", "음악", ["나의 인생 플레이리스트는?", "학창 시절 가장 많이 들은 노래는?", "노래방 18번은?"]],
  ["food", "음식", ["비 오는 날 무조건 생각나는 음식은?", "해장할 때 먹는 음식은?", "여름에 꼭 먹는 것은?"]],
  ["travel", "여행", ["다시 가고 싶은 국내 여행지는?"]],
  ["routine", "일상루틴", ["쉬는 날 꼭 하는 일은?", "출근길에 꼭 하는 일은?", "잠 안 올 때 하는 일은?"]],
  ["items", "생활꿀템", ["내돈내산 후회 없는 생활 꿀템은?"]],
  ["buy", "내돈내산", ["내돈내산 후회 없는 생활 꿀템은?", "자꾸 재구매하는 화장품은?", "선물로 받고 싶은 것은?"]],
  ["late-night", "야식", ["야식으로 제일 자주 먹는 것은?", "최애 라면은?"]],
  ["rainy", "비오는날", ["비 오는 날 무조건 생각나는 음식은?"]],
  ["drama", "다시보고싶은드라마", ["여러 번 다시 본 드라마는?", "인생 영화는?"]],
  ["cvs", "편의점", ["편의점에서 꼭 사는 것은?", "최애 라면은?"]],
  ["stress", "스트레스해소", ["스트레스 받을 때 하는 일은?", "잠 안 올 때 하는 일은?"]],
  ["karaoke", "노래방", ["노래방 18번은?"]],
  ["book", "책추천", ["추천하고 싶은 책은?"]],
  ["school", "학창시절", ["학창 시절 가장 많이 들은 노래는?"]],
];
const q = (t) => `'${t.replace(/'/g, "''")}'`;
const TOPICS = `
-- v2.3 주제 태그 (많이 찾는 키워드). 이미 있는 주제는 이름만 맞춘다
${TOPIC_MAP.map(([slug, name]) => `insert into beta.topics (slug, name) values (${q(slug)}, ${q(name)}) on conflict (slug) do update set name = excluded.name;`).join("\n")}
${TOPIC_MAP.map(([slug, , titles]) => `insert into beta.question_topics (question_id, topic_id)
  select qq.id, t.id from beta.questions qq, beta.topics t
  where t.slug = ${q(slug)} and qq.title in (${titles.map(q).join(", ")})
  on conflict do nothing;`).join("\n")}
-- 대표 주제(questions.topic_id)가 비어 있으면 첫 주제로
update beta.questions qq set topic_id = (select min(topic_id) from beta.question_topics qt where qt.question_id = qq.id)
  where qq.topic_id is null;
`;

const parts = [
  `-- Pickorea v2 베타 스키마 (자동 생성: node supabase/beta/build.mjs). 직접 고치지 말고 build.mjs 를 고친다.
-- Supabase SQL Editor 에서 한 번에 실행. 운영 public 스키마는 바꾸지 않는다 (읽어서 복사만).
-- 다시 만들려면: drop schema beta cascade; 후 이 파일을 다시 실행.
begin;
create schema beta;
grant usage on schema beta to anon, authenticated, service_role;
`,
  toBeta(mig("20261203000001_schema.sql")),
  toBeta(mig("20261203000002_functions.sql")),
  toBeta(mig("20261203000003_security.sql")),
  COPY,
  toBeta(mig("20261206000001_v2_schema.sql")),
  toBeta(mig("20261206000002_v2_functions.sql")),
  toBeta(mig("20261206000003_v2_backfill.sql")),
  toBeta(mig("20261206000004_v2_security.sql")),
  `
-- 주제·시리즈 예시 (대시보드에서 바꿔도 됨)
insert into beta.topics (slug, name) values ('music', '음악'), ('food', '음식'), ('travel', '여행'), ('routine', '일상 루틴'), ('items', '살림템');
insert into beta.series (name, weekday) values ('월요 추억픽', 1), ('수요 맛픽', 3), ('금요 소비픽', 5);
`,
  toBeta(mig("20261207000001_v23.sql")),
  TOPICS,
  toBeta(mig("20261207000002_similar_display.sql")),
  `

-- Data API(PostgREST) 가 새 스키마를 다시 읽게
notify pgrst, 'reload schema';
commit;
`,
];

writeFileSync(path.join(here, "beta_setup.sql"), parts.join("\n"));
console.log("wrote supabase/beta/beta_setup.sql");

// 다시 만들기: 같은 트랜잭션 안에서 beta 를 지우고 운영 public 에서 새로 복사 (실패하면 아무것도 안 바뀜)
writeFileSync(
  path.join(here, "beta_refresh.sql"),
  parts
    .join("\n")
    .replace(/^begin;$/m, "begin;\n-- [주의] 2026-12-07부터 beta 가 운영 DB 다. 이 파일을 실행하면 운영 v2 답변이 모두 사라진다. 쓰지 말 것\n-- 기존 beta 를 지우고 운영 public 에서 새로 복사한다 (beta 에만 있던 데이터는 사라진다)\ndrop schema if exists beta cascade;"),
);
console.log("wrote supabase/beta/beta_refresh.sql");

// v2.3 추가분만: 이미 운영 중인 beta 에 실행 (추가만 함, 기존 데이터 유지)
writeFileSync(
  path.join(here, "beta_v23.sql"),
  [
    `-- Pickorea v2.3 추가분 (자동 생성: node supabase/beta/build.mjs). 운영 중인 beta 스키마에 한 번 실행.
-- 추가만 한다: questions.featured_on, question_topics, 인덱스, live_stats/today_answer_counts/topic_trends, 주제 태그
begin;
`,
    toBeta(mig("20261207000001_v23.sql")),
    TOPICS,
    `
notify pgrst, 'reload schema';
commit;
`,
  ].join("\n"),
);
console.log("wrote supabase/beta/beta_v23.sql");

// 표기 가이드 추가분: 한글 오타 안내(자모 비교) + 표시 이름 = 가장 많이 쓰인 표기
writeFileSync(
  path.join(here, "beta_similar.sql"),
  [
    `-- Pickorea 표기 가이드 추가분 (자동 생성: node supabase/beta/build.mjs). 운영 중인 beta 스키마에 한 번 실행.
-- 기존 함수의 이름·인자·반환 열은 그대로라 지금 운영 코드에 영향 없음. 두 번 실행해도 됨
begin;
`,
    toBeta(mig("20261207000002_similar_display.sql")),
    `
notify pgrst, 'reload schema';
commit;
`,
  ].join("\n"),
);
console.log("wrote supabase/beta/beta_similar.sql");

// v3 추가분: dev DB(지금 Supabase 프로젝트의 beta 스키마)에 한 번 실행.
// 운영용 pickorea-prod 는 이 파일이 아니라 migrations/ 전체를 순서대로 적용한다 (public 스키마)
writeFileSync(
  path.join(here, "beta_v3.sql"),
  [
    `-- Pickorea v3 추가분 (자동 생성: node supabase/beta/build.mjs). dev DB 의 beta 스키마에 한 번 실행.
-- [주의] pickorea-prod 로 옮기기 전까지 www.fly.or.kr 도 이 스키마를 쓴다.
-- 한 트랜잭션이라 중간에 실패하면 아무것도 바뀌지 않는다. 기존 행은 지우지 않는다
begin;
set local lock_timeout = '5s';  -- 사용 중인 표를 오래 기다리며 막지 않게
`,
    toBeta(mig("20261217000001_v3.sql")),
    `
notify pgrst, 'reload schema';
commit;
`,
  ].join("\n"),
);
console.log("wrote supabase/beta/beta_v3.sql");

// 코리아픽 사진 저장소: dev 프로젝트에 한 번 실행. 표는 건드리지 않는다
writeFileSync(
  path.join(here, "beta_pick_images.sql"),
  [
    "-- 코리아픽 사진 저장소 (자동 생성: node supabase/beta/build.mjs). dev 프로젝트의 SQL Editor 에서 한 번 실행\nbegin;\n",
    toBeta(mig("20261217000002_pick_images.sql")),
    "\ncommit;\n",
  ].join("\n"),
);
console.log("wrote supabase/beta/beta_pick_images.sql");

// 기초 데이터(주제·금칙어)를 dev 의 beta 스키마용으로
writeFileSync(
  path.join(here, "beta_seed_base.sql"),
  "-- 자동 생성: node supabase/beta/build.mjs (원본 supabase/seed_base.sql)\n" + toBeta(readFileSync(path.join(here, "..", "seed_base.sql"), "utf8")),
);
console.log("wrote supabase/beta/beta_seed_base.sql");

// 신고 처리·답변 항목 정리(병합) 화면: dev DB 의 beta 스키마에 한 번 실행. 열 하나와 관리자 함수만 더한다
writeFileSync(
  path.join(here, "beta_moderation.sql"),
  [
    `-- 신고·병합 관리자 화면 (자동 생성: node supabase/beta/build.mjs). dev DB 의 beta 스키마에 한 번 실행.
-- 한 트랜잭션이라 중간에 실패하면 아무것도 바뀌지 않는다. 기존 행은 지우지 않는다
begin;
set local lock_timeout = '5s';
`,
    toBeta(mig("20261218000001_moderation.sql")),
    `
notify pgrst, 'reload schema';
commit;
`,
  ].join("\n"),
);
console.log("wrote supabase/beta/beta_moderation.sql");
