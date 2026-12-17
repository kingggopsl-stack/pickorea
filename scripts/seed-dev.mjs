// 가짜 데이터(supabase/seed_fake.sql)를 dev DB 에 넣는다. prod 이거나 확실하지 않으면 멈춘다 (seed-guard.mjs).
// 확인만: node scripts/seed-dev.mjs      실제 실행: node scripts/seed-dev.mjs --run
import fs from "node:fs";
import pg from "pg";
import { loadEnv } from "./env.mjs";
import { projectRef, seedBlockReason } from "./seed-guard.mjs";

const env = loadEnv();
const reason = seedBlockReason(env);
if (reason) {
  console.error("시드를 실행하지 않았어요:", reason);
  process.exit(1);
}
const schema = env.NEXT_PUBLIC_DB_SCHEMA || "public";
if (!/^(public|beta)$/.test(schema)) throw new Error(`모르는 스키마: ${schema}`);
console.log(`대상: ${projectRef(env.DATABASE_URL) ?? "로컬"} / ${schema}`);
if (!process.argv.includes("--run")) {
  console.log("확인만 했어요. 넣으려면 --run 을 붙여 주세요");
  process.exit(0);
}

const sql = fs.readFileSync(new URL("../supabase/seed_fake.sql", import.meta.url), "utf8").replace(/\bpublic\./g, `${schema}.`);
const client = new pg.Client({ connectionString: env.DATABASE_URL });
await client.connect();
try {
  await client.query("begin");
  await client.query("set local pickorea.allow_fake_seed = 'dev'");
  await client.query(sql);
  await client.query("commit");
  console.log("가짜 데이터를 넣었어요");
} catch (e) {
  await client.query("rollback");
  throw e;
} finally {
  await client.end();
}
