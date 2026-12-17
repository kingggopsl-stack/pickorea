import { describe, expect, it } from "vitest";
import { browseHref, closedHref, legacyResultsHref, meHref, parseBrowse, parseBrowseStatus, parseClosed, parseMe, parsePick, pickHref } from "@/lib/subnav";
import { tasteSummary } from "@/lib/taste";

describe("소메뉴 query 해석 (잘못된 값은 기본)", () => {
  it("둘러보기", () => {
    expect(parseBrowse("food", { sort: "new" })).toEqual({ c: "food", sort: "new" });
    expect(parseBrowse("all", {})).toEqual({ c: "all", sort: "hot" });
    expect(parseBrowse("nope", { sort: "zzz" })).toEqual({ c: "all", sort: "hot" });
    expect(browseHref({ c: "food", sort: "hot" })).toBe("/c/food");
    expect(browseHref({ c: "all", sort: "closing" })).toBe("/c/all?sort=closing");
  });
  it("둘러보기 › 결과 나옴", () => {
    expect(parseBrowseStatus({})).toBe("open");
    expect(parseBrowseStatus({ status: "closed" })).toBe("closed");
    expect(parseBrowseStatus({ status: "x" })).toBe("open");
    expect(parseClosed("hobby", { sort: "popular" })).toEqual({ c: "hobby", sort: "popular" });
    expect(parseClosed("all", { sort: "hot" })).toEqual({ c: "all", sort: "new" });
    expect(closedHref({ c: "all", sort: "new" })).toBe("/c/all?status=closed");
    expect(closedHref({ c: "food", sort: "popular" })).toBe("/c/food?status=closed&sort=popular");
  });
  it("옛 결과 탭 주소", () => {
    expect(legacyResultsHref({})).toBe("/c/all?status=closed");
    expect(legacyResultsHref({ chip: "all" })).toBe("/c/all?status=closed");
    expect(legacyResultsHref({ f: "food", sort: "popular" })).toBe("/c/food?status=closed&sort=popular");
    expect(legacyResultsHref({ f: "mine" })).toBe("/me?s=closed");
    expect(legacyResultsHref({ f: "//evil.com" })).toBe("/c/all?status=closed");
  });
  it("코리아픽", () => {
    expect(parsePick({ theme: "food" })).toEqual({ theme: "food" });
    expect(parsePick({ theme: "x" })).toEqual({ theme: "all" });
    expect(pickHref({ theme: "all" })).toBe("/pick");
    expect(pickHref({ theme: "travel" })).toBe("/pick?theme=travel");
  });
  it("내 페이지", () => {
    expect(parseMe({})).toEqual({ tab: "list", s: "all", sort: "recent" });
    expect(parseMe({ tab: "taste" }).tab).toBe("taste");
    expect(parseMe({ tab: "admin", s: "x", sort: ["deadline", "recent"] })).toEqual({ tab: "list", s: "all", sort: "deadline" });
    expect(meHref({ tab: "list", s: "closed", sort: "deadline" })).toBe("/me?s=closed&sort=deadline");
    expect(meHref({ tab: "taste", s: "closed", sort: "deadline" })).toBe("/me?tab=taste");
  });
});

describe("취향 요약", () => {
  it("겹친 사람·나만 적은 항목·평균 순위·카테고리", () => {
    const t = tasteSummary({
      answered: 3,
      lists: [
        { ranks: [{ mentions: 313, rank: 1 }, { mentions: 199, rank: 3 }, { mentions: 1, rank: null }] },
        { ranks: [{ mentions: 2, rank: 4 }, { mentions: 1, rank: 7 }] },
      ],
      categories: ["food", "food", "hobby"],
    });
    expect(t.maxOverlap).toBe(312);
    expect(t.alone).toBe(2);
    expect(t.avgRank).toBe(3); // (1 + 3 + 4) / 3 = 2.67
    expect(t.byCategory[0]).toEqual({ id: "food", count: 2 });
    expect(t.byCategory[1]).toEqual({ id: "hobby", count: 1 });
    expect(t.byCategory).toHaveLength(5);
  });
  it("순위 있는 항목이 없으면 평균 순위 없음", () => {
    expect(tasteSummary({ answered: 1, lists: [{ ranks: [{ mentions: 1, rank: null }] }], categories: ["daily"] }).avgRank).toBeNull();
  });
});
