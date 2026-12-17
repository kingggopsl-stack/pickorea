import { describe, expect, it } from "vitest";
import { mergeSeen, unseenIds } from "@/lib/resultsSeen";
import { gnbTabFor } from "@/lib/gnb";

describe("새 결과 빨간 점", () => {
  it("본 적 없는 결과만 새 결과", () => {
    expect(unseenIds([5, 3, 1], [])).toEqual([5, 3, 1]);
    expect(unseenIds([5, 3, 1], [3])).toEqual([5, 1]);
    expect(unseenIds([], [3])).toEqual([]);
  });
  it("내 리스트를 열어 저장하면 새 결과 0", () => {
    const seen = mergeSeen([2], [5, 3, 2]);
    expect(seen).toEqual([2, 5, 3]);
    expect(unseenIds([5, 3, 2], seen)).toEqual([]);
  });
  it("저장 목록은 최근 200개까지", () => {
    const seen = mergeSeen(
      Array.from({ length: 200 }, (_, i) => i),
      [999],
    );
    expect(seen).toHaveLength(200);
    expect(seen.at(-1)).toBe(999);
    expect(seen[0]).toBe(1);
  });
});

describe("하단 메뉴를 띄우는 화면", () => {
  it.each([
    ["/", "home"],
    ["/c/all", "browse"],
    ["/c/food", "browse"],
    ["/t/음식", "browse"],
    ["/pick", "pick"],
    ["/me", "me"],
    ["/me/settings", "me"],
  ])("%s → %s", (path, tab) => expect(gnbTabFor(path)).toBe(tab));
  it.each(["/about", "/ask", "/pick/winter-trip", "/login", "/admin", "/q/1", "/q/1/result", "/a/abc", "/terms", "/privacy", "/rules"])("%s → 숨김", (path) => expect(gnbTabFor(path)).toBeNull());
});
