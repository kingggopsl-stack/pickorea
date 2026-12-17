import { expect, test, type Page } from "@playwright/test";

/**
 * v2.4 하단 메뉴(GNB) B안 · 결과 탭 · 서비스 소개 진입 3곳.
 * 읽기만 한다 (운영 beta DB 를 읽어도 쓰지 않음). HANDOFF.md 6절 완료 기준.
 */

type Ev = [string, string, Record<string, unknown>?];

/** 첫 방문 팝업을 끄고, GA 를 가짜 gtag 로 바꿔 이벤트를 window.__ev 에 모은다 (실제 GA 로 보내지 않음) */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("pk_onboard_v2", "e2e");
      localStorage.setItem("pk_help_tip_v23", "1");
    } catch {}
    const w = window as unknown as { __ev: unknown[]; gtag: unknown };
    w.__ev = [];
    const fn = (...a: unknown[]) => w.__ev.push(a);
    Object.defineProperty(window, "gtag", { configurable: true, get: () => fn, set: () => {} });
    // 개발 서버의 Next 표시(N 버튼)가 왼쪽 아래 홈 탭 위에 떠서 누르기를 가로막는다 (운영에는 없음)
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(s);
    });
  });
});

async function events(page: Page, name: string) {
  return ((await page.evaluate(() => (window as unknown as { __ev: unknown[] }).__ev)) as Ev[]).filter((e) => e[0] === "event" && e[1] === name);
}

async function expectAboutView(page: Page, source: string) {
  await expect(page).toHaveURL(/\/about$/); // from= 은 이벤트를 보낸 뒤 지운다
  await expect.poll(async () => (await events(page, "about_view")).map((e) => e[2]?.source)).toContain(source);
}

const gnb = (page: Page) => page.getByRole("navigation", { name: "하단 메뉴" });

test("GNB: 5칸 이동과 현재 탭 표시, 탭 화면이 아니면 숨김", async ({ page }) => {
  await page.goto("/");
  const nav = gnb(page);
  await expect(nav.getByRole("link")).toHaveText(["홈", "둘러보기", "결과", "질문하기", "내 페이지"]);
  await expect(nav.getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");

  const cases: [string, RegExp][] = [
    ["둘러보기", /\/c\/all$/],
    ["결과", /\/results$/],
    ["질문하기", /\/ask$/],
    ["내 페이지", /\/me$/],
    ["홈", /\/$/],
  ];
  for (const [name, url] of cases) {
    await nav.getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  }
  await expect.poll(async () => (await events(page, "gnb_click")).map((e) => e[2]?.tab)).toEqual(["browse", "results", "ask", "me", "home"]);

  for (const path of ["/about", "/q/1", "/terms"]) {
    await page.goto(path);
    await expect(gnb(page)).toHaveCount(0);
  }
});

for (const width of [360, 390, 430]) {
  test(`GNB ${width}px: 탭 이름 한 줄, 질문하기는 다른 탭과 같은 모양`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/results");
    const info = await gnb(page)
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((a) => {
          const text = [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)!;
          const range = document.createRange();
          range.selectNodeContents(text);
          const cs = getComputedStyle(a);
          const svg = a.querySelector("svg")!;
          return {
            lines: range.getClientRects().length,
            width: Math.round(a.getBoundingClientRect().width),
            height: a.getBoundingClientRect().height,
            font: `${cs.fontSize} ${cs.fontWeight} ${cs.color} ${cs.backgroundColor}`,
            icon: `${svg.getAttribute("width")} ${svg.getAttribute("stroke-width")}`,
          };
        }),
      );
    for (const t of info) {
      expect(t.lines).toBe(1);
      expect(t.height).toBeGreaterThanOrEqual(44);
    }
    // 0 홈 · 1 둘러보기 · 2 결과(선택) · 3 질문하기 · 4 내 페이지
    const [home, browse, , ask, me] = info;
    for (const other of [home, browse, me]) {
      expect(ask.width).toBe(other.width);
      expect(ask.font).toBe(other.font);
      expect(ask.icon).toBe(other.icon);
    }
    // 바가 화면 안(아래 여백 14px)에 있다
    const box = (await gnb(page).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800 - 14 + 1);
  });
}

test("결과 탭 빨간 점: 새 결과가 있을 때만, 결과 탭을 열면 사라짐", async ({ page }) => {
  await page.route("**/api/me/results", (r) => r.fulfill({ json: { ids: [1] } }));
  await page.goto("/");
  const dot = gnb(page).getByRole("img", { name: "새 결과" });
  await expect(dot).toBeVisible();
  await gnb(page).getByRole("link", { name: "결과" }).click();
  await expect(page.getByRole("heading", { name: "결과" })).toBeVisible();
  await expect(dot).toHaveCount(0);
  await expect.poll(async () => (await events(page, "result_tab_view")).length).toBeGreaterThan(0);
  await page.goto("/");
  await expect(gnb(page).getByRole("link", { name: "홈" })).toBeVisible();
  await expect(dot).toHaveCount(0);
});

test("결과 탭 빨간 점: 새 결과가 없으면 없음", async ({ page }) => {
  await page.route("**/api/me/results", (r) => r.fulfill({ json: { ids: [] } }));
  await page.goto("/");
  await expect(gnb(page).getByRole("link", { name: "결과" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(gnb(page).getByRole("img", { name: "새 결과" })).toHaveCount(0);
});

test("결과 탭(S10): 내가 답한(기본) → 모든 결과 보기 = 전체 칩, 마감된 질문의 1위", async ({ page }) => {
  await page.goto("/results");
  await expect(page.getByRole("tab", { name: /내가 답한/ })).toHaveAttribute("aria-selected", "true");
  // 새 기기라 내가 답한 질문이 없다
  await expect(page.getByText("아직 결과가 나온 질문이 없어요")).toBeVisible();
  await page.getByRole("button", { name: "모든 결과 보기" }).click();
  await expect(page).toHaveURL(/f=all/);
  await expect(page.getByRole("tab", { name: "전체" })).toHaveAttribute("aria-selected", "true");
  const card = page.getByTestId("result-card").first();
  if (await card.count()) {
    await expect(card).toContainText(/\d+명 중 \d+명/);
    await card.click();
    await expect(page).toHaveURL(/\/q\/\d+\/result$/);
  }
});

test("홈: 보관함 아이콘 없음, 결과 나온 질문 레일 없음", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: /보관함/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "결과 나온 질문" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "이용 방법" })).toBeVisible();
});

test("진입 1: 홈 맨 아래 소개 띠는 끝까지 내려야 보이고 /about 으로 간다", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const entry = page.getByTestId("about-entry");
  await expect(entry).not.toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(entry).toBeInViewport();
  await expect(entry).not.toHaveAttribute("role", "dialog");
  await expect(page.getByRole("contentinfo")).toContainText("© Pickorea");
  await entry.click();
  await expectAboutView(page, "home_footer");
});

test("홈 ? 버튼은 첫 방문 팝업을 다시 연다 (v3)", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const popup = page.getByRole("dialog", { name: "처음 오셨나요?" });
  await expect(popup).toHaveCount(0);
  await page.getByRole("button", { name: "이용 방법" }).click();
  await expect(popup).toBeVisible();
  await popup.getByRole("button", { name: "먼저 둘러볼게요" }).click();
  await expect(popup).toHaveCount(0);
});

test("진입 2: 설정 › 이용 방법 시트 → 소개 전체 보기", async ({ page }) => {
  await page.goto("/me/settings");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "이용 방법" }).click();
  const sheet = page.getByRole("dialog", { name: "Pickorea, 이렇게 써요" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("listitem")).toHaveCount(3);
  await sheet.getByRole("link", { name: /Pickorea 소개 전체 보기/ }).click();
  await expectAboutView(page, "help_sheet");
});

test("진입 3: 내 페이지 › 설정 › 서비스 소개", async ({ page }) => {
  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "내 페이지" })).toBeVisible();
  await page.getByRole("link", { name: "설정" }).click();
  await expect(page).toHaveURL(/\/me\/settings$/);
  const group = page.getByRole("region", { name: "Pickorea" });
  await expect(group.getByRole("link").first()).toHaveText(/서비스 소개/);
  await group.getByRole("link", { name: /서비스 소개/ }).click();
  await expectAboutView(page, "settings");
});

test("/about: 직접 접속, 뒤로(히스토리 없음 → 홈), 끝 버튼 → 홈", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1, name: "사람들의 취향이 모이는 곳" })).toBeVisible();
  await expectAboutView(page, "direct");
  await expect(gnb(page)).toHaveCount(0);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/about\/opengraph-image/);
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/about");
  await page.getByRole("link", { name: "오늘의 질문에 답하기" }).last().click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => (await events(page, "about_cta_click")).length).toBe(1);
});

test("/about: 앱 안에서 들어오면 뒤로 = 이전 화면", async ({ page }) => {
  await page.goto("/me/settings");
  await page.getByRole("link", { name: /서비스 소개/ }).click();
  await expect(page).toHaveURL(/\/about$/);
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page).toHaveURL(/\/me\/settings$/);
});

test("/about 링크 미리보기 이미지가 만들어진다", async ({ request }) => {
  const og = await request.get("/about/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
});
