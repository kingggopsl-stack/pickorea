import { expect, test, type Page } from "@playwright/test";

/**
 * v2.4 탭별 소메뉴(칩 한 줄)·내 페이지 탭 3개. HANDOFF-subnav.md 5절 완료 기준.
 * 읽기만 한다 (운영 beta DB 를 읽어도 쓰지 않음).
 */

type Ev = [string, string, Record<string, unknown>?];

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
    // 개발 서버의 Next 표시(N 버튼)가 하단 메뉴 홈 탭을 가린다 (운영에는 없음)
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

/** 이벤트 속성 중 tab·chip·sort 만 (공통 속성 device_id 등은 뺌) */
const core = (e: Ev) => Object.fromEntries(Object.entries(e[2] ?? {}).filter(([k]) => ["tab", "chip", "sort"].includes(k)));

const chips = (page: Page) => page.locator(".pk-subnav").getByRole("tablist");
const chip = (page: Page, name: string | RegExp) => chips(page).getByRole("tab", { name });
const gnbLink = (page: Page, name: string) => page.getByRole("navigation", { name: "하단 메뉴" }).getByRole("link", { name });

test("세 탭의 칩 줄이 같은 부품·같은 모양", async ({ page }) => {
  const look = async (path: string) => {
    await page.goto(path);
    await expect(chips(page)).toBeVisible();
    return chips(page).evaluate((rail) => {
      const style = (el: Element) => {
        const c = getComputedStyle(el);
        return [c.height, c.paddingLeft, c.borderRadius, c.fontSize, c.fontWeight, c.backgroundColor, c.color].join(" ");
      };
      const sel = rail.querySelector('[aria-selected="true"]')!;
      const other = rail.querySelector('[aria-selected="false"]')!;
      const wrap = getComputedStyle(rail.parentElement!);
      return { gap: getComputedStyle(rail).columnGap, sticky: wrap.position, bg: wrap.backgroundColor, sel: style(sel), other: style(other) };
    });
  };
  const browse = await look("/c/all");
  const results = await look("/c/all?status=closed");
  const me = await look("/me");
  expect(results).toEqual(browse);
  expect(me).toEqual(browse);
  expect(browse.sticky).toBe("sticky");
  expect(browse.sel).toContain("36px");
});

for (const width of [360, 390, 430]) {
  test(`${width}px: 칩 줄이 가로로 넘겨지고 오른쪽이 흐리며 스크롤해도 위에 붙음`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const path of ["/c/all", "/c/all?status=closed"]) {
      await page.goto(path);
      const rail = chips(page);
      const { scroll, client } = await rail.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(scroll).toBeGreaterThan(client);
      const fade = page.locator(".pk-subnav-fade");
      await expect(fade).toBeVisible();
      expect((await fade.boundingBox())!.width).toBe(32);
      // 가로로 넘겨진다
      await rail.evaluate((el) => (el.scrollLeft = 200));
      expect(await rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    }
    // 목록이 긴 둘러보기에서 아래로 내려도 칩 줄이 맨 위에 붙어 있다 (목록이 길 때처럼 높이를 늘림)
    await page.goto("/c/all");
    await page.waitForLoadState("networkidle");
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const el = document.querySelector(".pk-subnav") as HTMLElement;
          el.parentElement!.style.minHeight = "3000px";
          window.scrollTo(0, 600);
          return Math.round(el.getBoundingClientRect().top);
        }),
      )
      .toBe(0);
  });
}

test("소메뉴 안의 소메뉴 없음: 칩 줄은 한 줄, 정렬·상태는 작은 글자 줄", async ({ page }) => {
  for (const path of ["/c/all", "/c/all?status=closed", "/me"]) {
    await page.goto(path);
    await expect(page.getByRole("tablist")).toHaveCount(1);
  }
  await page.goto("/c/all");
  await expect(page.getByRole("group", { name: "정렬" }).getByRole("button")).toHaveText(["인기", "새 질문", "마감 임박"]);
});

test("둘러보기: 카테고리 칩을 바꾸면 화면 이동 없이 목록만 바뀜, 주소·이벤트 맞음", async ({ page }) => {
  await page.goto("/c/all");
  await page.evaluate(() => ((window as unknown as { __stay: number }).__stay = 1));
  const navigations: string[] = [];
  page.on("request", (r) => r.isNavigationRequest() && navigations.push(r.url()));
  await chip(page, /먹고 마시는 일상/).click();
  await expect(page).toHaveURL(/\/c\/food$/);
  await expect(chip(page, /먹고 마시는 일상/)).toHaveAttribute("aria-selected", "true");
  const cats = await page.getByTestId("browse-list").locator("li").allInnerTexts();
  for (const t of cats) expect(t).toContain("먹고 마시는 일상");
  await page.getByRole("group", { name: "정렬" }).getByRole("button", { name: "새 질문" }).click();
  await expect(page).toHaveURL(/\/c\/food\?sort=new$/);
  expect(await page.evaluate(() => (window as unknown as { __stay?: number }).__stay)).toBe(1);
  expect(navigations).toEqual([]);
  await expect.poll(async () => (await events(page, "subnav_click")).map(core)).toContainEqual({ tab: "browse", chip: "food" });
  await expect.poll(async () => (await events(page, "subnav_sort")).map(core)).toContainEqual({ tab: "browse", sort: "new" });
});

test("query 복원: 새로고침·잘못된 값·탭을 옮겼다 돌아오기", async ({ page }) => {
  await page.goto("/c/hobby?sort=closing");
  await expect(chip(page, /취미와 라이프스타일/)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "마감 임박" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(chip(page, /취미와 라이프스타일/)).toHaveAttribute("aria-selected", "true");

  await page.goto("/c/all?sort=zzz");
  await expect(chip(page, "전체")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "인기" })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/c/all?status=zzz");
  await expect(page.getByRole("group", { name: "상태" }).getByRole("button", { name: /진행 중/ })).toHaveAttribute("aria-pressed", "true");

  // 둘러보기에서 칩을 바꾸고 → 내 페이지 → 하단 둘러보기로 돌아오면 그대로
  await page.goto("/c/all");
  await chip(page, /공감과 일상/).click();
  await page.getByRole("button", { name: "새 질문" }).click();
  await expect(page).toHaveURL(/\/c\/daily\?sort=new$/);
  await gnbLink(page, "내 페이지").click();
  await expect(page).toHaveURL(/\/me$/);
  await gnbLink(page, "둘러보기").click();
  await expect(page).toHaveURL(/\/c\/daily\?sort=new$/);
  await expect(chip(page, /공감과 일상/)).toHaveAttribute("aria-selected", "true");
  // 결과 나옴으로 바꾼 것도 기억한다
  await page.getByRole("group", { name: "상태" }).getByRole("button", { name: /결과 나옴/ }).click();
  await expect(page).toHaveURL(/\/c\/daily\?status=closed$/);
  await gnbLink(page, "내 페이지").click();
  await expect(page).toHaveURL(/\/me$/);
  await gnbLink(page, "둘러보기").click();
  await expect(page).toHaveURL(/\/c\/daily\?status=closed$/);

  await page.goto("/me?tab=taste");
  await expect(chip(page, "취향 요약")).toHaveAttribute("aria-selected", "true");
});

test("둘러보기 › 결과 나옴: 카테고리를 거르고, 진행 중으로 돌아와도 카테고리는 그대로", async ({ page }) => {
  await page.goto("/c/all?status=closed");
  const cards = page.getByTestId("result-card");
  const all = await cards.count();
  await chip(page, /먹고 마시는 일상/).click();
  await expect(page).toHaveURL(/\/c\/food\?status=closed$/);
  expect(await cards.count()).toBeLessThanOrEqual(all);
  for (const t of await cards.allInnerTexts()) expect(t).toContain("먹고 마시는 일상");
  if (await cards.count()) await expect(cards.first()).toContainText(/\d+명 중 \d+명/);
  await page.getByRole("button", { name: "참여 많은" }).click();
  await expect(page).toHaveURL(/status=closed&sort=popular$/);
  await page.getByRole("group", { name: "상태" }).getByRole("button", { name: /진행 중/ }).click();
  await expect(page).toHaveURL(/\/c\/food$/);
  await expect(chip(page, /먹고 마시는 일상/)).toHaveAttribute("aria-selected", "true");
});

test("내 페이지: 칩 3개, 점선 띠, 내 질문 빈 화면, 취향 요약", async ({ page }) => {
  await page.goto("/me");
  await expect(page.getByRole("heading", { name: "내 페이지" })).toBeVisible();
  await expect(page.getByTestId("device-only")).toContainText("이 기기에만 저장돼요");
  await expect(chips(page).getByRole("tab")).toHaveText([/내 리스트/, "내 질문", "취향 요약"]);
  // 내 리스트 = 기존 보관함
  await expect(page.getByRole("region", { name: "프로필" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "내 리스트" })).toBeVisible();

  await chip(page, "내 질문").click();
  await expect(page).toHaveURL(/\/me\?tab=questions$/);
  await expect(page.getByText("곧 질문을 제안할 수 있어요")).toBeVisible();
  await expect(page.getByRole("tabpanel").getByRole("button")).toHaveCount(0);

  await chip(page, "취향 요약").click();
  await expect(page).toHaveURL(/\/me\?tab=taste$/);
  // 새 기기라 답한 질문 0개
  await expect(page.getByText("질문에 답하면 여기에 내 취향이 모여요")).toBeVisible();
  await page.getByRole("link", { name: "오늘의 질문에 답하기" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => (await events(page, "subnav_click")).map((e) => e[2]?.chip)).toEqual(["questions", "taste"]);
});
