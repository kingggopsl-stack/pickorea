// 지금 .env.local 이 가리키는 DB 를 읽어 backups/<시각>_<스키마>/ 에 표마다 JSON 으로 저장한다 (읽기만 함).
// 실행: node scripts/backup-db.mjs
import fs from "node:fs";
import path from "node:path";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const schema = env.NEXT_PUBLIC_DB_SCHEMA || "public";
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 가 필요해요");

// 표 이름: 정렬 기준(기본 키)
const TABLES = {
  questions: "id", answers: "id", devices: "device_id", items: "id", item_aliases: "question_id,normalized",
  answer_items: "answer_id,item_id", likes: "answer_id,device_id", reports: "answer_id,device_id", topics: "id",
  question_topics: "question_id,topic_id", series: "id", merge_candidates: "id", banned_words: "word",
};
const stamp = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
const dir = path.join("backups", `${stamp}_${schema}`);
fs.mkdirSync(dir, { recursive: true });

for (const [table, order] of Object.entries(TABLES)) {
  const rows = [];
  for (let total = Infinity; rows.length < total; ) {
    const res = await fetch(`${url}/rest/v1/${table}?select=*&order=${order}&offset=${rows.length}&limit=1000`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Accept-Profile": schema, Prefer: "count=exact" },
    });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    total = Number(res.headers.get("content-range").split("/")[1]);
    const page = await res.json();
    if (page.length === 0 && rows.length < total) throw new Error(`${table}: ${rows.length}/${total} 에서 멈춤`);
    rows.push(...page);
  }
  fs.writeFileSync(path.join(dir, `${table}.json`), JSON.stringify(rows, null, 1));
  console.log(table.padEnd(18), rows.length);
}
console.log("저장:", path.resolve(dir));
