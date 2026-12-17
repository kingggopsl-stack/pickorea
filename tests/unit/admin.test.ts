import { describe, expect, it } from "vitest";
import { checkRow, CSV_TEMPLATE, decodeCsv, parseCsv, readQuestionCsv } from "@/lib/admin/csv";
import { adminError } from "@/lib/admin/errors";
import { addDays, kstInput, kstToIso, normalizeKst, openOnDate, questionSchema, statusNow } from "@/lib/admin/question";

const NOW = Date.parse("2026-12-18T00:00:00+09:00");
const TOPICS = ["여행", "겨울", "음식"];
const good = { title: "겨울에 가고 싶은 곳은?", category: "hobby", topics: "여행|겨울", qtype: "season", period_days: "5", opens_at: "2026-12-22 9:00" };

describe("질문 CSV", () => {
  it("따옴표·쉼표·줄바꿈·빈 줄·BOM", () => {
    expect(parseCsv('\uFEFFa,b\r\n"1, ""둘""","줄\n바꿈"\r\n\r\n,\n3,')).toEqual([["a", "b"], ['1, "둘"', "줄\n바꿈"], ["3", ""]]);
  });
  it("양식 파일은 그대로 통과한다", () => {
    const r = readQuestionCsv(CSV_TEMPLATE, TOPICS, NOW);
    expect(r.error).toBeUndefined();
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].errors).toEqual([]);
  });
  it("엑셀이 바꾼 시각 모양을 맞춘다", () => {
    expect(checkRow(good, TOPICS, NOW)).toMatchObject({ errors: [], values: { opens_at: "2026-12-22 09:00" } });
  });
  it.each([
    [{ title: "" }, "질문은"],
    [{ category: "travel" }, "카테고리"],
    [{ topics: "여행|우주" }, "없는 주제: 우주"],
    [{ topics: "여행|겨울|음식|여행" }, "주제는 3개"],
    [{ qtype: "etc" }, "qtype"],
    [{ opens_at: "2026-02-30 09:00" }, "opens_at"],
    [{ period_days: "" }, "period_days"],
    [{ closes_at: "2026-12-21 09:00" }, "마감은 시작보다"],
    [{ editor_picks: "1|2|3|4|5|6" }, "에디터 픽은 5개"],
    [{ korea_pick_candidate: "네" }, "true 또는 false"],
  ])("틀린 값을 알려 준다 %o", (change, msg) => {
    expect(checkRow({ ...good, ...change }, TOPICS, NOW).errors.join()).toContain(msg);
  });
  it("지난 날짜는 막지 않고 알려 준다", () => {
    expect(checkRow({ ...good, opens_at: "2026-12-17 09:00" }, TOPICS, NOW).notes).toEqual(["등록하면 바로 공개돼요"]);
    expect(checkRow({ ...good, opens_at: "2026-12-01 09:00" }, TOPICS, NOW).notes).toEqual(["이미 마감된 날짜예요"]);
  });
  it("열이 빠졌거나 칸이 밀리면 알려 준다", () => {
    expect(readQuestionCsv("title,category\n질문,food", TOPICS).error).toContain("opens_at");
    expect(readQuestionCsv("title,category,opens_at,period_days\n밥, 빵 중에?,food,2026-12-22 09:00,5", TOPICS, NOW).rows[0].errors.join()).toContain("쉼표");
  });
  it("CP949 파일도 읽는다", () => {
    expect(decodeCsv(new Uint8Array([0xc1, 0xfa, 0xb9, 0xae]).buffer)).toBe("질문");
  });
});

describe("시각·상태", () => {
  const q = { status: "scheduled" as const, opens_at: kstToIso("2026-12-22 09:00"), closes_at: kstToIso("2026-12-24 09:00") };
  it("한국 시각 왕복", () => {
    expect(q.opens_at).toBe("2026-12-22T00:00:00.000Z");
    expect(kstInput(q.opens_at)).toBe("2026-12-22T09:00");
    expect(normalizeKst("2026/1/2 9:05")).toBe("2026-01-02 09:05");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("공개된 질문의 상태는 시각으로 정한다", () => {
    expect(statusNow(q, NOW)).toBe("scheduled");
    expect(statusNow(q, Date.parse(q.opens_at))).toBe("open");
    expect(statusNow(q, Date.parse(q.closes_at))).toBe("closed");
    expect(statusNow({ ...q, status: "hidden" }, Date.parse(q.opens_at))).toBe("hidden");
  });
  it("그날 열려 있는지 (한국 날짜)", () => {
    expect(["2026-12-21", "2026-12-22", "2026-12-24", "2026-12-25"].map((d) => openOnDate(q, d))).toEqual([false, true, true, false]);
    expect(openOnDate({ ...q, status: "draft" }, "2026-12-22")).toBe(false);
  });
});

describe("질문 폼", () => {
  const form = { title: "질문이에요?", description: "", category: "food", qtype: "taste", topics: ["3", "1"], series: "", max_items: "5", item_noun: "", placeholder: "", opens_at: "2026-12-22T09:00", closes_at: "2026-12-23T09:00" };
  it("빈 칸은 기본값으로", () => {
    expect(questionSchema.parse(form)).toMatchObject({ topics: [3, 1], series: null, item_noun: "항목", placeholder: null, is_sponsored: false, opens_at: "2026-12-22T00:00:00.000Z" });
  });
  it("마감이 시작보다 빠르면 거절", () => {
    const r = questionSchema.safeParse({ ...form, closes_at: "2026-12-22T09:00" });
    expect(r.error?.issues[0].path).toEqual(["closes_at"]);
  });
});

it("DB 오류를 몇 번째 질문인지와 함께 보여 준다", () => {
  expect(adminError({ message: "row 3: unknown_topic: 우주" })).toBe("3번째 질문: 없는 주제: 우주");
  expect(adminError({ message: "row 2: banned_content" })).toContain("2번째 질문: 쓸 수 없는 표현");
  expect(adminError({ message: "forbidden" })).toContain("권한");
});
