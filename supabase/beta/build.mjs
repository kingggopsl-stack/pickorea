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
    .replace(/^begin;$/m, "begin;\n-- 기존 beta 를 지우고 운영 public 에서 새로 복사한다 (beta 에만 있던 데이터는 사라진다)\ndrop schema if exists beta cascade;"),
);
console.log("wrote supabase/beta/beta_refresh.sql");
