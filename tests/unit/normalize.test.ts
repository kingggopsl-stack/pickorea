import { describe, expect, it } from "vitest";
import pg from "pg";
import { normalizeItem } from "@/lib/normalize";

/** 표기 통일 표. JS(normalizeItem)와 DB(normalize_item)가 같은 결과를 내야 한다 */
export const CASES: [string, string][] = [
  ["밤편지 - 아이유", "밤편지아이유"],
  ["밤편지-아이유", "밤편지아이유"],
  ["  밤편지 (아이유) ", "밤편지아이유"],
  ["Ditto · NewJeans", "dittonewjeans"],
  ["DITTO - NEWJEANS", "dittonewjeans"],
  ["제주 우도", "제주우도"],
  ["제주\u3000우도", "제주우도"],
  ["제주\u00a0우도", "제주우도"],
  ["Hype Boy・NewJeans", "hypeboynewjeans"],
  ["김치전!", "김치전!"],
  ["---", ""],
  ["\u1100\u1161\u11a8", "각"], // 자모 조합형 → NFC
  // v2: [] 제거, 전각 → 반각
  ["너의 의미 [산울림]", "너의의미산울림"],
  ["ＤＩＴＴＯ－ＮｅｗＪｅａｎｓ", "dittonewjeans"],
  ["밤편지（아이유）", "밤편지아이유"],
  ["ＢＴＳ　다이너마이트", "bts다이너마이트"],
  ["１２３", "123"],
  ["ㅅㅂ", "ㅅㅂ"], // 호환 자모는 그대로 (금칙어 검사용)
];

describe("normalizeItem", () => {
  it.each(CASES)("%j → %j", (input, expected) => {
    expect(normalizeItem(input)).toBe(expected);
  });
});

// DATABASE_URL 이 있으면 DB 함수와 결과를 비교한다 (로컬 Supabase: postgres://postgres:postgres@127.0.0.1:54322/postgres)
const url = process.env.DATABASE_URL;
describe.skipIf(!url)("normalize_item (DB) 과 같은 결과", () => {
  it("모든 표가 일치", async () => {
    const c = new pg.Client({ connectionString: url });
    await c.connect();
    try {
      for (const [input] of CASES) {
        const { rows } = await c.query("select public.normalize_item($1) as v", [input]);
        expect(rows[0].v, input).toBe(normalizeItem(input));
      }
    } finally {
      await c.end();
    }
  });
});
