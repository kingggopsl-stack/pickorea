import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/**
 * v2 흐름. 출시 기준(handoff §7): 항목 1개 등록 → 취향 비교 → 카드 저장까지 오류 없음.
 * 시드가 들어간 로컬 DB(`pnpm db:reset`)와 `pnpm dev` 가 떠 있어야 한다.
 * 테스트마다 새 브라우저 컨텍스트 = 새 기기 ID.
 */

// 테스트가 중간에 실패해도 테스트 답이 DB에 남지 않게 지운다 (service_role, .env.local)
test.afterEach(async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const s = createClient(url, key, { db: { schema: process.env.NEXT_PUBLIC_DB_SCHEMA || "public" }, auth: { persistSession: false } });
  const { data: items } = await s.from("items").select("id").like("display_name", "E2E%");
  const ids = (items ?? []).map((i) => i.id);
  if (ids.length === 0) return;
  const { data: rows } = await s.from("answer_items").select("answer_id").in("item_id", ids);
  const answerIds = [...new Set((rows ?? []).map((r) => r.answer_id))];
  if (answerIds.length) await s.from("answers").delete().in("id", answerIds);
  await s.from("items").delete().in("id", ids);
});

/** 열린 질문 중 항목이 있는 것 하나와 그 항목 첫 글자 (자동완성 확인용, 데이터에 따라 다름) */
async function itemPrefix(): Promise<{ questionId: number; prefix: string } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const s = createClient(url, key, { db: { schema: process.env.NEXT_PUBLIC_DB_SCHEMA || "public" }, auth: { persistSession: false } });
  const now = new Date().toISOString();
  const { data: qs } = await s.from("questions").select("id").lte("opens_at", now).gt("closes_at", now);
  const ids = (qs ?? []).map((q) => q.id);
  if (ids.length === 0) return null;
  const { data } = await s.from("items").select("question_id, display_name").in("question_id", ids).is("merged_into", null).limit(1);
  const it = data?.[0];
  return it ? { questionId: it.question_id, prefix: Array.from(it.display_name as string)[0] } : null;
}

/** 취향 비교: 답변 2개 이상이면 "나와 겹친 사람", 처음이면 "첫 번째로 적었어요" */
const MATCH_OR_FIRST = /나와 겹친 사람|첫 번째로 적었어요/;

test("자동완성은 1글자부터 뜬다", async ({ page }) => {
  const p = await itemPrefix();
  test.skip(!p, "항목이 있는 열린 질문이 없음");
  await page.goto(`/q/${p!.questionId}?write=1`);
  await page.waitForLoadState("networkidle");
  const sheet = page.getByRole("dialog", { name: "답 작성" });
  await sheet.getByLabel("항목 1").fill(p!.prefix);
  await expect(sheet.getByRole("option").first()).toBeVisible();
});

async function closeOnboarding(page: Page) {
  const close = page.getByRole("button", { name: "먼저 둘러볼게요" });
  if (await close.isVisible().catch(() => false)) await close.click();
}

test("항목 1개 등록 → 취향 비교 → 이름 바꾸기 → 결과 → 내 페이지", async ({ page }, info) => {
  const mineItem = `E2E ${info.project.name} ${Date.now()}`;
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // O-10 첫 방문 팝업 → [먼저 둘러볼게요] → ? 말풍선 → ?는 이용 방법 시트(v2.4)
  const onboard = page.getByRole("dialog", { name: "처음 오셨나요?" });
  await expect(onboard).toBeVisible();
  await onboard.getByRole("button", { name: "먼저 둘러볼게요" }).click();
  await expect(onboard).toHaveCount(0);
  await expect(page.getByText("이용 방법은 여기서 언제든 다시 볼 수 있어요")).toBeVisible();
  await page.getByRole("button", { name: "이용 방법" }).click();
  const help = page.getByRole("dialog", { name: "Pickorea, 이렇게 써요" });
  await expect(help).toBeVisible();
  await help.getByRole("button", { name: "확인" }).click();

  // 홈 v2.3: 실시간 줄, 지금 인기 카테고리 탭
  await expect(page.getByRole("heading", { name: /사람들의 취향이/ })).toBeVisible();
  await page.getByRole("tab", { name: "먹고 마시는" }).click();
  await expect(page.getByRole("link", { name: "먹고 마시는 질문 모두 보기 →" })).toBeVisible();
  await page.getByRole("tab", { name: "전체" }).click();

  // S1 → S3: 입력칸 1개로 시작, 닉네임 칸 없음
  await page.getByRole("link", { name: "하나만 적어도 좋아요" }).first().click();
  const sheet = page.getByRole("dialog", { name: "답 작성" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("combobox")).toHaveCount(1);
  await expect(sheet.getByLabel("닉네임")).toHaveCount(0);
  await expect(sheet.getByText("닉네임은 등록한 뒤에 정할 수 있어요")).toBeVisible();

  await sheet.getByLabel("항목 1").fill(mineItem);
  await sheet.getByRole("button", { name: "등록하기" }).click();

  // S4 취향 비교
  await expect(page.getByText(MATCH_OR_FIRST).first()).toBeVisible();
  await expect(page.getByText("당신이 처음 적었어요")).toBeVisible();
  // 취향 티켓: 맨 아래 "픽커 이름 · 날짜", [이 티켓 저장하기], [이름 바꾸기]
  const ticket = page.getByRole("article", { name: "나의 취향 티켓" });
  await expect(ticket.getByText(/픽커 \d{4} · \d{4}\.\d{2}\.\d{2}/)).toBeVisible();
  await expect(page.getByRole("button", { name: "이 티켓 저장하기" })).toBeVisible();
  await page.getByRole("button", { name: "이름 바꾸기" }).click();
  await page.getByLabel("닉네임").fill("E2E봇");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(ticket.getByText(/E2E봇 · /)).toBeVisible();

  // 결과 탭
  await page.getByRole("link", { name: "결과 전체 보기" }).click();
  // 답변 10개부터 공개: 그 전에는 "아직 모으는 중이에요"
  await expect(page.getByText(/Pickorea 참여자 답변 집계|아직 모으는 중이에요/).first()).toBeVisible();

  // S6 내 페이지 (보관함)
  await page.goto("/me");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "내 페이지" })).toBeVisible();
  await expect(page.getByText(mineItem)).toBeVisible();
  await page.getByRole("group", { name: "상태" }).getByRole("button", { name: "결과 나옴" }).click();
  await expect(page.getByText(mineItem)).toHaveCount(0);
  await page.getByRole("group", { name: "상태" }).getByRole("button", { name: "전체" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("···").click();
  await page.getByRole("button", { name: "삭제" }).click();
  await expect(page.getByText("아직 적은 답이 없어요.")).toBeVisible();
});

test("금칙어·연락처는 등록되지 않는다", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await closeOnboarding(page);
  await page.getByRole("link", { name: "하나만 적어도 좋아요" }).first().click();
  const sheet = page.getByRole("dialog", { name: "답 작성" });
  await sheet.getByLabel("항목 1").fill("010-1234-5678");
  await sheet.getByRole("button", { name: "등록하기" }).click();
  await expect(sheet.getByRole("alert")).toContainText("연락처");
});

test("결과 탭: 답변이 많은 질문은 TOP 10·집계 기준이 보인다", async ({ page }) => {
  await page.goto("/q/1/result");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("가장 많이 언급된 항목 TOP 10").first()).toBeVisible();
  await expect(page.getByText(/Pickorea 참여자 답변 집계/)).toBeVisible();
});

test("둘러보기(S8): 카테고리 칩, 옛 결과 나옴 탭은 결과 탭으로, 없는 카테고리는 404", async ({ page }) => {
  await page.goto("/c/all");
  await expect(page.getByRole("heading", { name: "둘러보기" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "전체" })).toHaveAttribute("aria-selected", "true");
  await page.goto("/c/food");
  await expect(page.getByRole("tab", { name: /먹고 마시는 일상/ })).toHaveAttribute("aria-selected", "true");
  await page.goto("/c/all?s=closed");
  await expect(page).toHaveURL(/\/results\?f=all/);
  await page.goto("/c/nope");
  await expect(page.getByText("찾는 페이지가 없어요")).toBeVisible();
});

test("링크 미리보기·결과 카드 이미지가 만들어진다", async ({ request }) => {
  const og = await request.get("/q/1/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
  const card = await request.get("/q/1/result-card");
  expect(card.status()).toBe(200);
  expect(card.headers()["content-type"]).toContain("image/png");
});
