import { describe, expect, it } from "vitest";
import { defaultTitle, emptyItem, matchesTop, pickIssue, pickSchema, publishCheck, refillItems, toPreview, type AdminPick, type PickDraft } from "@/lib/admin/pick";

const row = (item_id: number, rank: number, mentions: number) => ({ item_id, rank, mentions, display_name: `항목${item_id}` });
const top = [row(1, 1, 20), row(2, 2, 10), row(3, 3, 5), row(4, 4, 3)];
const item = (id: number, body = "") => ({ ...emptyItem(row(id, 1, 1)), body });
const draft: PickDraft = {
  slug: "winter-trip", theme: "travel", title: "겨울에 가고 싶은 여행지 TOP 3", subtitle: "", intro: "소개", pick_type: "data", next_question_id: null,
  is_sponsored: false, sponsor_name: "", cover_url: null, surprise_items: [], items: [item(1), item(2), item(3)],
};
const question = { id: 9, category: "hobby" as const, title: "질문", opens_at: "2026-12-01T00:00:00Z", closes_at: "2026-12-10T00:00:00Z", status: "closed" as const };
const pick: AdminPick = { ...draft, id: 1, status: "draft", published_at: null, sample_n: null, as_of: null, picked: {}, question, next: null };
const error = (change: object) => {
  const r = pickSchema.safeParse({ ...draft, ...change });
  return r.success ? "" : pickIssue(r.error);
};

describe("코리아픽 초안", () => {
  it("질문으로 제목을 만든다", () => {
    expect(defaultTitle("최애 라면은?", "data")).toBe("최애 라면 TOP 3");
    expect(defaultTitle("연말이면 꼭 찾아 듣는 노래는 ?", "editor")).toBe("연말이면 꼭 찾아 듣는 노래");
  });
  it("순위를 다시 가져오면 같은 항목의 글은 따라가고, 빠지는 글만 알려 준다", () => {
    const r = refillItems([item(2, "둘"), item(9, "아홉"), item(8)], top);
    expect(r.items.map((i) => [i.item_id, i.body])).toEqual([[1, ""], [2, "둘"], [3, ""]]);
    expect(r.dropped).toEqual(["항목9"]);
    expect(matchesTop(r.items, top)).toBe(true);
    expect(matchesTop([item(2), item(1), item(3)], top)).toBe(false);
  });
});

describe("저장 검사", () => {
  it("맞는 값은 통과", () => expect(error({})).toBe(""));
  it.each([
    [{ slug: "겨울" }, "주소는 영문"],
    [{ title: "참여자 30명이 고른 겨울 여행지" }, "저절로 붙어요"],
    [{ intro: "한국인이 가장 좋아하는 곳" }, "쓸 수 없는 표현"],
    [{ is_sponsored: true }, "협찬사 이름"],
    [{ cover_url: "https://example.com/a.jpg" }, "사진을 다시"],
    [{ items: [item(1), item(2), item(3), item(4)] }, "3위까지"],
    [{ items: [item(1), { ...item(2), links: [{ label: "보기", url: "javascript:alert(1)", kind: "info" }] }] }, "2번째 항목: 링크 주소는 https"],
    [{ items: [{ ...item(1), headline: " " }] }, "1번째 항목: 항목 이름"],
  ])("틀린 값을 알려 준다 %o", (change, msg) => expect(error(change)).toContain(msg));
});

describe("발행 검사", () => {
  it("마감된 질문, 답 30개, 순위가 같으면 발행할 수 있다", () => expect(publishCheck(pick, 30, top).blocks).toEqual([]));
  it("참여자 편은 답 29개·열린 질문·다른 순위면 막는다", () => {
    expect(publishCheck(pick, 29, top).blocks.join()).toContain("실제 답이 29개");
    expect(publishCheck({ ...pick, question: { ...question, status: "open" } }, 30, top).blocks.join()).toContain("아직 열려");
    expect(publishCheck(pick, 30, [top[1], top[0], top[2]]).blocks.join()).toContain("순위 다시 가져오기");
  });
  it("에디터 편은 답이 적어도 되지만 항목과 공개된 질문은 있어야 한다", () => {
    const e = { ...pick, pick_type: "editor" as const };
    expect(publishCheck(e, 2, []).blocks).toEqual([]);
    expect(publishCheck(e, 2, []).warns.join()).toContain("순위 표현");
    expect(publishCheck({ ...e, items: [] }, 2, []).blocks).toHaveLength(1);
    expect(publishCheck({ ...e, question: { ...question, status: "hidden" } }, 2, []).blocks).toHaveLength(1);
  });
  it("미리보기는 지금 숫자를 보여 준다", () => {
    const p = toPreview(pick, 37, top, [], "2026-12-26");
    expect(p).toMatchObject({ sample_n: 37, as_of: "2026-12-26", items: [{ rank: 1, picked_n: 20 }, { rank: 2, picked_n: 10 }, { rank: 3, picked_n: 5 }] });
  });
});
