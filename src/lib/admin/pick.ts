import { z } from "zod";
import type { CategoryId } from "@/lib/categories";
import type { PickDetail, PickLink, PickQuestion, RankRow } from "@/lib/data/types";
import { PICK_THEMES, type PickTheme } from "@/lib/subnav";
import { DB_SCHEMA } from "@/lib/supabase/schema";
import { kstDate, statusNow, type Status } from "./question";

/** 관리자 코리아픽 작성 규칙 (화면과 서버가 같이 쓴다) */
export const PICK_MIN_ANSWERS = 30;
export const THEME_NAMES: Record<PickTheme, string> = { travel: "여행", food: "음식", product: "제품", content: "콘텐츠" };
/** 사진 저장소는 스키마마다 따로 (같은 프로젝트를 dev 와 운영이 함께 쓴다) */
export const PICK_BUCKET = DB_SCHEMA === "prod" ? "picks-prod" : "picks";

export type PickItemDraft = {
  item_id: number | null;
  headline: string;
  body: string;
  quote_answer_id: string | null;
  image_url: string | null;
  links: PickLink[];
};
export type PickDraft = {
  slug: string;
  theme: PickTheme | null;
  title: string;
  subtitle: string;
  intro: string;
  pick_type: "data" | "editor";
  next_question_id: number | null;
  is_sponsored: boolean;
  sponsor_name: string;
  cover_url: string | null;
  surprise_items: string[];
  items: PickItemDraft[];
};
export type AdminPickQuestion = PickQuestion & { status: Status };
export type AdminPick = PickDraft & {
  id: number;
  status: "draft" | "published";
  published_at: string | null;
  sample_n: number | null;
  as_of: string | null;
  picked: Record<number, number | null>;
  question: AdminPickQuestion;
  next: AdminPickQuestion | null;
};
export type Quote = { id: string; nickname: string; note: string; itemIds: number[] };

/** "올겨울 나의 필수템은?" → "올겨울 나의 필수템 TOP 3". 에디터 편은 참여자 순위가 아니라 TOP 3 을 붙이지 않는다 */
export const defaultTitle = (question: string, type: PickDraft["pick_type"]) => `${question.trim().replace(/[은는]?\s*[?？]+$/, "").trim()}${type === "data" ? " TOP 3" : ""}`;

const THEME_BY_CATEGORY: Record<CategoryId, PickTheme> = { food: "food", shop: "product", hobby: "travel", memory: "content", daily: "content" };
export const defaultTheme = (c: CategoryId) => THEME_BY_CATEGORY[c];

export const emptyItem = (r?: RankRow): PickItemDraft => ({ item_id: r?.item_id ?? null, headline: r?.display_name ?? "", body: "", quote_answer_id: null, image_url: null, links: [] });

const hasText = (i: PickItemDraft) => Boolean(i.body.trim() || i.quote_answer_id || i.image_url || i.links.length);

/** 지금 순위로 다시 채운다. 같은 항목에 써 둔 글은 따라가고, 순위에서 빠진 항목은 dropped 로 알려 준다 */
export function refillItems(items: PickItemDraft[], top: RankRow[]): { items: PickItemDraft[]; dropped: string[] } {
  const keep = top.slice(0, 3).map((r) => items.find((i) => i.item_id === r.item_id) ?? emptyItem(r));
  return { items: keep, dropped: items.filter((i) => !keep.includes(i) && hasText(i)).map((i) => i.headline) };
}

/** 항목 글을 그대로 두고 순서만 다른지까지 본다 (참여자 편은 1~3위가 실제 순위와 같아야 한다) */
export const matchesTop = (items: Pick<PickItemDraft, "item_id">[], top: Pick<RankRow, "item_id">[]) =>
  items.map((i) => i.item_id).join() === top.slice(0, 3).map((r) => r.item_id).join();

/** 발행을 막는 것(blocks)과 알려만 주는 것(warns) */
export function publishCheck(p: AdminPick, count: number, top: RankRow[]): { blocks: string[]; warns: string[] } {
  const blocks: string[] = [];
  const warns: string[] = [];
  const live = p.question.status === "open" || p.question.status === "closed";
  if (!live) blocks.push("공개된 질문이 아니에요. 질문부터 공개해 주세요");
  if (!p.theme) blocks.push("유형을 골라 주세요");
  if (!p.items.length) blocks.push("순위 항목을 하나 이상 넣어 주세요");
  if (p.pick_type === "data") {
    if (count < PICK_MIN_ANSWERS) blocks.push(`실제 답이 ${count}개예요. ${PICK_MIN_ANSWERS}개가 안 되면 '에디터가 고른 픽'으로만 낼 수 있어요`);
    if (p.question.status === "open") blocks.push("질문이 아직 열려 있어요. 마감된 뒤에 발행해 주세요");
    if (p.items.length && !matchesTop(p.items, top)) blocks.push("적어 둔 순위가 지금 1~3위와 달라요. 작성 화면에서 '순위 다시 가져오기'를 눌러 주세요");
  }
  if (p.pick_type === "editor" && /TOP ?\d|\d위/i.test(p.title)) warns.push("에디터 편 제목에 순위 표현(TOP, n위)이 있어요. 참여자 순위로 보일 수 있어요");
  const noBody = p.items.filter((i) => !i.body.trim()).map((i) => i.headline);
  if (noBody.length) warns.push(`본문이 없는 항목: ${noBody.join(", ")}`);
  if (!p.intro.trim()) warns.push("소개글이 없어요");
  if (!p.cover_url) warns.push("커버 사진이 없어 카테고리 색과 도형으로 나와요");
  if (!p.next) warns.push("이어지는 질문이 없어요");
  else if (p.next.status !== "open") warns.push("이어지는 질문이 지금 열려 있지 않아 열릴 때까지 [나도 적어보기]가 나오지 않아요");
  return { blocks, warns };
}

/** 사이트의 상세 화면 모양으로 바꾼다. 발행 전이면 지금 숫자로 미리 보여 준다 */
export function toPreview(p: AdminPick, count: number, top: RankRow[], quotes: Quote[], today = kstDate()): PickDetail {
  const draft = p.status === "draft";
  const mentions = new Map(top.map((r) => [r.item_id, r.mentions]));
  return {
    id: p.id, slug: p.slug, title: p.title, pick_type: p.pick_type, theme: p.theme ?? "content", segment: null,
    sample_n: draft ? count : p.sample_n,
    as_of: draft ? today : p.as_of,
    is_sponsored: p.is_sponsored, sponsor_name: p.sponsor_name || null, cover_url: p.cover_url,
    question: p.question, next: p.next, subtitle: p.subtitle || null, intro: p.intro || null, surprise_items: p.surprise_items,
    items: p.items.map((i, n) => {
      const quote = quotes.find((x) => x.id === i.quote_answer_id);
      return {
        rank: n + 1, headline: i.headline, body: i.body || null, image_url: i.image_url, links: i.links,
        picked_n: draft ? (i.item_id === null ? null : (mentions.get(i.item_id) ?? null)) : (p.picked[n + 1] ?? null),
        quote: quote ? { nickname: quote.nickname, note: quote.note } : null,
      };
    }),
  };
}

export const questionNow = <T extends AdminPickQuestion>(q: T): T => ({ ...q, status: statusNow(q) });

// ── 저장할 때 검사 ────────────────────────────────────────

const BANNED = /한국인이 가장|전국민|국민 ?1위|한국의 (?:순위)/;
const clean = (max: number, name: string) =>
  z
    .string()
    .trim()
    .max(max, `${name}: ${max}자까지 적을 수 있어요`)
    .refine((v) => !BANNED.test(v), `${name}에 쓸 수 없는 표현이 있어요. 순위는 늘 '참여자' 기준으로 적어 주세요`);

/** 사진은 이 사이트의 저장소에 올린 것만 쓴다 (남의 사이트 사진 주소는 지워지거나 저작권 문제가 생긴다) */
const image = z
  .string()
  .nullable()
  .refine((v) => v === null || v.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PICK_BUCKET}/`), "사진을 다시 올려 주세요");

const link = z.object({
  label: z.string().trim().min(1, "링크 이름을 적어 주세요").max(20, "링크 이름은 20자까지예요"),
  url: z.string().trim().max(1000, "링크 주소가 너무 길어요").refine((v) => {
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "링크 주소는 https:// 로 시작해야 해요"),
  kind: z.enum(["info", "affiliate"]),
});

const id = z.number().int().positive();

export const pickSchema = z
  .object({
    slug: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,79}$/, "주소는 영문 소문자·숫자·- 로 2~80자예요"),
    theme: z.enum(PICK_THEMES).nullable(),
    title: clean(80, "제목")
      .refine((v) => v.length >= 2, "제목을 적어 주세요")
      .refine((v) => !/^(참여자|에디터가)\s/.test(v), "'참여자 n명이 고른'은 저절로 붙어요. 제목에서 빼 주세요"),
    subtitle: clean(80, "한 줄 설명"),
    intro: clean(600, "소개글"),
    pick_type: z.enum(["data", "editor"]),
    next_question_id: id.nullable(),
    is_sponsored: z.boolean(),
    sponsor_name: clean(30, "협찬사 이름"),
    cover_url: image,
    surprise_items: z.array(clean(40, "의외의 선택").refine((v) => v !== "", "빈 칸이 있어요")).max(6, "의외의 선택은 6개까지예요"),
    items: z
      .array(
        z.object({
          item_id: id.nullable(),
          headline: clean(80, "항목 이름").refine((v) => v !== "", "항목 이름을 적어 주세요"),
          body: clean(800, "본문"),
          quote_answer_id: z.guid().nullable(),
          image_url: image,
          links: z
            .array(link)
            .max(4, "링크는 4개까지예요")
            .refine((l) => new Set(l.map((x) => x.url)).size === l.length, "같은 링크가 두 번 있어요"),
        }),
      )
      .max(5, "항목은 5개까지예요"),
  })
  .refine((v) => !v.is_sponsored || v.sponsor_name, { message: "협찬사 이름을 적어 주세요", path: ["sponsor_name"] })
  .refine((v) => v.pick_type === "editor" || v.items.length <= 3, { message: "참여자 편은 3위까지예요", path: ["items"] });

/** 검사 결과에서 첫 문제 한 줄 */
export function pickIssue(e: z.ZodError): string {
  const { path, message } = e.issues[0];
  return path[0] === "items" && typeof path[1] === "number" ? `${path[1] + 1}번째 항목: ${message}` : message;
}
