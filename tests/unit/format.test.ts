import { describe, expect, it } from "vitest";
import { basisText, josa, josaRo, maxLabel, mmdd, pct, timeAgo } from "@/lib/format";

describe("format", () => {
  it("집계 기준 문구", () => {
    expect(basisText(1248, new Date("2026-12-02T03:00:00Z"))).toBe("Pickorea 참여자 답변 집계 · 답변 1,248개 · 2026.12.02 기준");
  });
  it("한국 시간 날짜", () => expect(mmdd("2026-12-07T16:00:00Z")).toBe("12.08"));
  it("시간 전", () => {
    const now = new Date("2026-12-03T12:00:00Z");
    expect(timeAgo("2026-12-03T10:00:00Z", now)).toBe("2시간 전");
    expect(timeAgo("2026-12-03T11:59:30Z", now)).toBe("방금");
  });
  it("조사", () => {
    expect(josa("음식", "이", "가")).toBe("이");
    expect(josa("여행지", "이", "가")).toBe("가");
  });
  it("최대 n개", () => {
    expect(maxLabel(5, "곡")).toBe("최대 5곡");
    expect(maxLabel(5, "일")).toBe("최대 5개");
  });
  it("비율", () => expect(pct(142, 1248)).toBe(11));
});

describe("josaRo", () => {
  it.each([["픽커 2481", "로"], ["픽커 1230", "으로"], ["픽커 0003", "으로"], ["E2E봇", "으로"], ["고양이", "로"], ["하늘", "로"], ["sky", "로"]])("%s → %s", (w, o) => {
    expect(josaRo(w)).toBe(o);
  });
});
