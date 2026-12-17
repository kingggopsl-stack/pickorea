import { describe, expect, it } from "vitest";
import { pickByline, pickDate, pickNext, segmentLabel } from "@/lib/picks";

const q = (id: number, open: boolean) => ({
  id,
  category: "food" as const,
  title: `질문 ${id}`,
  opens_at: "2026-12-01T00:00:00Z",
  closes_at: open ? "2026-12-31T00:00:00Z" : "2026-12-10T00:00:00Z",
});
const now = Date.parse("2026-12-17T00:00:00Z");

describe("코리아픽 문구", () => {
  it("실제 답이면 참여자 수, 에디터 편이면 숫자 없이", () => {
    expect(pickByline({ pick_type: "data", segment: null, sample_n: 1312 })).toBe("참여자 1,312명이 고른 결과");
    expect(pickByline({ pick_type: "editor", segment: null, sample_n: 12 })).toBe("에디터가 고른 픽");
  });
  it("세그먼트", () => {
    expect(segmentLabel(null)).toBe("");
    expect(segmentLabel({ age_band: "20s", gender: "male" })).toBe("20대 남성 ");
    expect(segmentLabel({ age_band: "x" })).toBe("");
    expect(pickByline({ pick_type: "data", segment: { age_band: "20s" }, sample_n: 41 })).toBe("20대 참여자 41명이 고른 결과");
  });
  it("날짜", () => {
    expect(pickDate("2026-12-27")).toBe("2026.12.27");
    expect(pickDate(null)).toBeNull();
  });
});

describe("이어지는 질문", () => {
  it("이어지는 질문이 열려 있으면 먼저, 아니면 열린 원래 질문, 둘 다 닫히면 없음", () => {
    expect(pickNext({ question: q(1, false), next: q(2, true) }, now)).toMatchObject({ kind: "next", question: { id: 2 } });
    expect(pickNext({ question: q(1, true), next: q(2, false) }, now)).toMatchObject({ kind: "same", question: { id: 1 } });
    expect(pickNext({ question: q(1, false), next: null }, now)).toBeNull();
  });
});
