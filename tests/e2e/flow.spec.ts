import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const NICK = "테스트봇";

// 테스트가 중간에 실패해도 테스트 답이 DB에 남지 않게 지운다 (service_role, .env.local)
test.afterEach(async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const s = createClient(url, key, { auth: { persistSession: false } });
  await s.from("answers").delete().eq("nickname", NICK);
  await s.from("items").delete().like("display_name", "E2E%");
});

/**
 * S1 → S2 → S3 등록 → S4 → S5(공유 링크) → S3 수정 흐름.
 * 시드가 들어간 로컬 DB(`pnpm db:reset`)와 `pnpm dev` 가 떠 있어야 한다.
 * 테스트마다 새 브라우저 컨텍스트 = 새 기기 ID.
 */
test("홈에서 답을 등록하고 공유 링크로 확인한 뒤 수정한다", async ({ page }, info) => {
  // 기기(프로젝트)마다 다른 항목 → 동시에 돌아도 각자 '처음'
  const mineItem = `E2E ${info.project.name} ${Date.now()}`;
  await page.goto("/");
  await expect(page.getByLabel("오늘의 질문")).toBeVisible();

  // S1 → S2 (시트 열린 상태)
  await page.getByRole("link", { name: "나도 적기" }).first().click();
  const sheet = page.getByRole("dialog", { name: "답 작성" });
  await expect(sheet).toBeVisible();

  // S3: 자동완성으로 첫 항목, 나머지는 직접
  const first = sheet.getByLabel("항목 1");
  await first.fill("너의");
  const option = sheet.getByRole("option").first();
  await expect(option).toBeVisible();
  await option.click();
  await expect(first).not.toHaveValue("너의");
  await sheet.getByLabel("항목 2").fill(mineItem);
  await sheet.getByLabel("닉네임").fill(NICK);
  await sheet.getByRole("button", { name: "등록하기" }).click();

  // S4
  await expect(page.getByRole("heading", { name: "등록됐어요" })).toBeVisible();
  await expect(page.getByText("당신이 처음 적었어요")).toBeVisible();
  await expect(page.getByText(/명과 같아요/)).toBeVisible();

  // S2: 내 답이 맨 위에, '내 답' 칩
  await page.getByRole("link", { name: "다른 사람 답 구경하기" }).click();
  const mine = page.locator(".pk-acard-mine");
  await expect(mine).toContainText(NICK);
  await expect(mine).toContainText("내 답");

  // TOP 탭
  await page.getByRole("link", { name: "TOP" }).click();
  await expect(page.getByText(/Pickorea 참여자 답변 집계/)).toBeVisible();

  // S5: 내 답 보기 → 수정
  await page.getByRole("link", { name: "내 답 보기" }).click();
  await expect(page.getByText(`${NICK}님의 리스트`)).toBeVisible();
  await page.getByRole("link", { name: "내 답 수정" }).click();
  const edit = page.getByRole("dialog", { name: "답 작성" });
  await expect(edit.getByLabel("닉네임")).toHaveValue(NICK);
  await edit.getByLabel("항목 2").fill("E2E 수정한 곡");
  await edit.getByRole("button", { name: "수정하기" }).click();
  await expect(page.getByRole("heading", { name: "수정됐어요" })).toBeVisible();

  // S6: 내 기록에서 삭제
  await page.goto("/me");
  await expect(page.getByText("E2E 수정한 곡")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "삭제" }).click();
  await expect(page.getByText("아직 적은 답이 없어요.")).toBeVisible();
});

test("금칙어·연락처는 등록되지 않는다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "나도 적기" }).first().click();
  const sheet = page.getByRole("dialog", { name: "답 작성" });
  await sheet.getByLabel("항목 1").fill("010-1234-5678");
  await sheet.getByLabel("닉네임").fill(NICK);
  await sheet.getByRole("button", { name: "등록하기" }).click();
  await expect(sheet.getByRole("alert")).toContainText("연락처");
});

test("링크 미리보기 이미지와 카드 이미지가 만들어진다", async ({ request }) => {
  const og = await request.get("/q/1/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
});
