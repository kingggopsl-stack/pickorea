// 배포한 사이트를 읽기만 하며 점검한다 (DB 에 아무것도 쓰지 않는다).
// 실행: node scripts/smoke.mjs https://www.fly.or.kr [--no-login]
//   --no-login  로그인 버튼(구글·카카오)이 아직 꺼져 있어도 실패로 보지 않는다
//
// 고정 기기 쿠키(pk_did)를 보내서, 처음 온 방문자처럼 devices 행이 새로 생기지 않게 한다.
// 질문이 하나도 열려 있지 않으면 질문 화면 점검은 건너뛴다 (전환 직후 ~ 첫 질문 공개 전)
const site = (process.argv.find((a) => /^https?:\/\//.test(a)) ?? "").replace(/\/$/, "");
if (!site) {
  console.log("사용법: node scripts/smoke.mjs https://사이트주소 [--no-login]");
  process.exit(2);
}
const needLogin = !process.argv.includes("--no-login");
const COOKIE = "pk_did=00000000-0000-4000-8000-000000000000; pk_onboard_v2=1";
const BROKEN = "잠시 문제가 생겼어요";
let fails = 0;
const ok = (name, cond, why = "") => {
  if (!cond) fails++;
  console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !why ? "" : ` — ${why}`}`);
};
async function get(path) {
  const t0 = Date.now();
  try {
    const r = await fetch(site + path, { headers: { cookie: COOKIE, "user-agent": "pickorea-smoke" }, redirect: "follow" });
    const type = r.headers.get("content-type") ?? "";
    const body = type.startsWith("text/") ? await r.text() : "";
    if (!body) await r.arrayBuffer();
    return { status: r.status, type, body, ms: Date.now() - t0, url: r.url };
  } catch (e) {
    return { status: 0, type: "", body: "", ms: Date.now() - t0, url: "", error: String(e) };
  }
}
async function page(path, must = []) {
  const r = await get(path);
  const missing = must.filter((m) => !r.body.includes(m));
  ok(`${path} (${r.status}, ${r.ms}ms)`, r.status === 200 && !r.body.includes(BROKEN) && !missing.length, r.error ?? (missing.length ? `없는 글: ${missing.join(", ")}` : r.body.includes(BROKEN) ? "오류 화면" : `상태 ${r.status}`));
  return r;
}
async function image(path) {
  const r = await get(path);
  ok(`${path} 이미지 (${r.ms}ms)`, r.status === 200 && r.type.startsWith("image/"), r.error ?? `${r.status} ${r.type}`);
}

console.log(`점검: ${site}\n`);
console.log("화면");
await page("/", ["사람들의 취향이"]);
const browse = await page("/c/all", ["둘러보기"]);
const closed = await page("/c/all?status=closed");
await page("/pick");
await page("/me");
await page("/me/settings");
for (const p of ["/about", "/terms", "/privacy", "/rules", "/ask"]) await page(p);
await page("/login", needLogin ? ["Google로 시작하기", "카카오로 시작하기"] : []);

console.log("\n막혀야 하는 곳");
for (const p of ["/admin", "/admin/questions", "/admin/reports"]) {
  const r = await get(p);
  ok(`${p} 은 로그인 전 404 화면`, r.body.includes("찾는 페이지가 없어요") && !r.body.includes("오늘 할 일"), `상태 ${r.status}`);
}
const missing = await get("/q/999999999");
ok("없는 질문은 404 화면", missing.body.includes("찾는 페이지가 없어요"));

console.log("\n이미지");
await image("/about/opengraph-image");

const id = browse.body.match(/href="\/q\/(\d+)"/)?.[1];
if (!id) console.log("\n열린 질문이 없어 질문 화면 점검은 건너뜀");
else {
  console.log(`\n질문 ${id}`);
  await page(`/q/${id}`);
  await page(`/q/${id}/result`);
  await page(`/q/${id}?write=1`);
  await image(`/q/${id}/opengraph-image`);
}
// 결과 카드는 답이 10개 이상인 질문만 만든다: 결과 나온 질문으로 본다
const done = closed.body.match(/href="\/q\/(\d+)(?:\/result)?"/)?.[1];
if (done) {
  console.log(`\n결과 나온 질문 ${done}`);
  await page(`/q/${done}/result`);
  await image(`/q/${done}/result-card`);
}
const picks = (await get("/pick")).body.match(/href="\/pick\/([\w-]+)"/)?.[1];
if (picks) {
  console.log(`\n코리아픽 ${picks}`);
  await page(`/pick/${picks}`);
}

console.log(fails ? `\n실패 ${fails}개` : "\n모두 통과");
process.exit(fails ? 1 : 0);
