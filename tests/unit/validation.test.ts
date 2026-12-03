import { describe, expect, it } from "vitest";
import { answerSchema } from "@/lib/validation";

const base = { questionId: 1, nickname: "해삐니스", items: ["밤편지 - 아이유"], note: "" };
const parse = (patch: object, max = 5) => answerSchema(max).safeParse({ ...base, ...patch });

describe("answerSchema", () => {
  it("정상 입력", () => {
    const r = parse({ items: ["a", " ", "b"] });
    expect(r.success && r.data.items).toEqual(["a", "b"]);
    expect(r.success && r.data.note).toBeNull();
  });
  it("항목 0개 거부", () => expect(parse({ items: ["", "  "] }).success).toBe(false));
  it("항목 6개 거부", () => expect(parse({ items: ["1", "2", "3", "4", "5", "6"] }).success).toBe(false));
  it("질문별 상한", () => expect(parse({ items: ["1", "2", "3"] }, 2).success).toBe(false));
  it("항목 40자까지", () => {
    expect(parse({ items: ["가".repeat(40)] }).success).toBe(true);
    expect(parse({ items: ["가".repeat(41)] }).success).toBe(false);
  });
  it("한마디 60자까지", () => {
    expect(parse({ note: "가".repeat(60) }).success).toBe(true);
    expect(parse({ note: "가".repeat(61) }).success).toBe(false);
  });
  it("닉네임 2~12자", () => {
    expect(parse({ nickname: "가" }).success).toBe(false);
    expect(parse({ nickname: " 가나 " }).success).toBe(true);
    expect(parse({ nickname: "가".repeat(13) }).success).toBe(false);
  });
});
