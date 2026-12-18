// pickorea-prod(운영) 첫 설치 SQL 을 만든다. 실행: node supabase/prod/build.mjs → supabase/prod/prod_setup.sql
// - migrations/ 전체를 이름 순서대로 + seed_base.sql(주제·금칙어). 가짜 데이터(seed_fake.sql)는 넣지 않는다
// - public 스키마 그대로 (dev 의 beta 와 다르다). 한 트랜잭션이라 중간에 실패하면 아무것도 생기지 않는다
// - 빈 새 프로젝트에 한 번만 실행한다. 이미 표가 있으면 첫 줄에서 멈춘다
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const migs = readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const seed = readFileSync(path.join(root, "seed_base.sql"), "utf8");
if (/answers|devices/.test(seed.replace(/--.*$/gm, "").match(/insert into\s+[\w.]+/gi)?.join(" ") ?? "")) throw new Error("seed_base.sql 에 답·기기 데이터가 있어요");

const out = [
  `-- Pickorea 운영(pickorea-prod) 첫 설치 (자동 생성: node supabase/prod/build.mjs). 직접 고치지 말고 migrations/ 를 고친다.
-- 새 프로젝트의 SQL Editor 에서 한 번에 실행. 가짜 데이터는 들어 있지 않다 (seed_fake.sql 제외).
-- 들어 있는 것: ${migs.join(", ")}, seed_base.sql
begin;
do $$ begin
  if to_regclass('public.questions') is not null then
    raise exception '이미 설치된 프로젝트예요. 빈 새 프로젝트에서만 실행하세요';
  end if;
end $$;
`,
  ...migs.map((f) => `-- ════════ ${f} ════════\n${readFileSync(path.join(root, "migrations", f), "utf8")}`),
  `-- ════════ seed_base.sql ════════\n${seed}`,
  `
notify pgrst, 'reload schema';
commit;
`,
];
writeFileSync(path.join(here, "prod_setup.sql"), out.join("\n"));
console.log(`wrote supabase/prod/prod_setup.sql (${migs.length} migrations + seed_base)`);
