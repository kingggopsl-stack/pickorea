// 운영용 `prod` 스키마 설치 SQL 을 만든다. 실행: node supabase/prod/build.mjs → supabase/prod/prod_setup.sql
// - migrations/ 전체를 이름 순서대로 + seed_base.sql(주제·금칙어). 가짜 데이터(seed_fake.sql)는 넣지 않는다
// - 지금 Supabase 프로젝트 안에 새 스키마 prod 를 만든다 (dev 의 beta, v1 의 public 은 건드리지 않는다). 한 트랜잭션이라 중간에 실패하면 아무것도 생기지 않는다
// - 저장소 이름·규칙도 prod 용으로 따로 만든다 (dev 의 picks 를 덮어쓰지 않게)
// - 한 번만 실행한다. prod 가 이미 있으면 첫 줄에서 멈춘다
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const migs = readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const seed = readFileSync(path.join(root, "seed_base.sql"), "utf8");
if (/answers|devices/.test(seed.replace(/--.*$/gm, "").match(/insert into\s+[\w.]+/gi)?.join(" ") ?? "")) throw new Error("seed_base.sql 에 답·기기 데이터가 있어요");

function toProd(sql) {
  const out = sql
    .replace(/create extension if not exists pgcrypto;\n/, "")
    .replace(/\bpublic\./g, "prod.")
    .replace(/in schema public\b/g, "in schema prod")
    .replace(/set search_path = public\b/g, "set search_path = prod")
    .replace(/\bpicks_images_admin\b/g, "picks_images_admin_prod")
    .replace(/'picks'/g, "'picks-prod'");
  const left = out.replace(/--.*$/gm, "").match(/\bpublic\.\w+|\bbeta\.\w+|'public'/g);
  if (left) throw new Error("prod 로 바꾸지 못한 이름: " + left.join(", "));
  return out;
}

const out = [
  `-- Pickorea 운영용 prod 스키마 설치 (자동 생성: node supabase/prod/build.mjs). 직접 고치지 말고 migrations/ 를 고친다.
-- pickorea 프로젝트의 SQL Editor 에서 한 번에 실행. beta(dev)·public(v1)은 건드리지 않는다. 가짜 데이터는 들어 있지 않다 (seed_fake.sql 제외).
-- 들어 있는 것: ${migs.join(", ")}, seed_base.sql
begin;
do $$ begin
  if to_regnamespace('prod') is not null then
    raise exception 'prod 가 이미 설치돼 있어요. 아무것도 바꾸지 않았어요';
  end if;
end $$;
set local lock_timeout = '5s';
create schema prod;
grant usage on schema prod to anon, authenticated, service_role;
`,
  ...migs.map((f) => `-- ════════ ${f} ════════\n${toProd(readFileSync(path.join(root, "migrations", f), "utf8"))}`),
  `-- ════════ seed_base.sql ════════\n${toProd(seed)}`,
  `
notify pgrst, 'reload schema';
commit;
`,
];
writeFileSync(path.join(here, "prod_setup.sql"), out.join("\n"));
console.log(`wrote supabase/prod/prod_setup.sql (${migs.length} migrations + seed_base)`);
