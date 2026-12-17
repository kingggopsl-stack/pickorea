import { z } from "zod";
import { CATEGORY_IDS, type CategoryId } from "@/lib/categories";

/** 관리자 화면의 질문 규칙. 시각은 모두 한국 시간으로 보여 주고 받는다 */
export const QTYPES = { taste: "취향", daily: "일상", brand: "브랜드", season: "시즌" } as const;
export type QType = keyof typeof QTYPES;

export const STATUSES = { open: "진행 중", scheduled: "예약", closed: "마감", draft: "초안", hidden: "숨김" } as const;
export type Status = keyof typeof STATUSES;
export const isStatus = (v: unknown): v is Status => typeof v === "string" && Object.hasOwn(STATUSES, v);

type Timed = { status: Status; opens_at: string; closes_at: string };

/** 지금 상태. DB 의 status 는 저장할 때 값이라 공개된 질문은 시각으로 다시 정한다 */
export function statusNow(q: Timed, now = Date.now()): Status {
  if (q.status === "draft" || q.status === "hidden") return q.status;
  if (now < Date.parse(q.opens_at)) return "scheduled";
  return now < Date.parse(q.closes_at) ? "open" : "closed";
}

const KST = 9 * 3600_000;
export const DAY_MS = 86400_000;

/** 한국 날짜 "2026-12-22" */
export const kstDate = (t: number | string = Date.now()) => new Date(new Date(t).getTime() + KST).toISOString().slice(0, 10);
/** datetime-local 칸에 넣는 한국 시각 "2026-12-22T09:00" */
export const kstInput = (t: number | string) => new Date(new Date(t).getTime() + KST).toISOString().slice(0, 16);
/** 목록에 쓰는 한국 시각 "12.22 09:00" */
export const kstLabel = (t: number | string) => kstInput(t).slice(5).replace("-", ".").replace("T", " ");
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** "2026-12-22 9:00", "2026/12/22 09:00", "2026-12-22T09:00" → "2026-12-22 09:00". 없는 날짜면 null */
export function normalizeKst(v: string): string | null {
  const m = v.trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[T ]+(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1);
  const out = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")} ${h.padStart(2, "0")}:${mi}`;
  const t = Date.parse(`${out.replace(" ", "T")}:00Z`);
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 16).replace("T", " ") !== out ? null : out;
}

/** 한국 시각 글자 → DB 에 넣는 시각 */
export const kstToIso = (v: string) => new Date(`${v.replace(" ", "T")}:00+09:00`).toISOString();

/** 그 날짜(한국)에 조금이라도 열려 있는 공개 질문인지 */
export function openOnDate(q: Timed, date: string): boolean {
  if (q.status === "draft" || q.status === "hidden") return false;
  const start = Date.parse(`${date}T00:00:00+09:00`);
  return Date.parse(q.opens_at) < start + DAY_MS && Date.parse(q.closes_at) > start;
}

const time = z.string().transform((v, ctx) => {
  const t = normalizeKst(v);
  if (t) return kstToIso(t);
  ctx.addIssue({ code: "custom", message: "날짜와 시각을 확인해 주세요" });
  return z.NEVER;
});
const check = z.string().optional().transform((v) => v === "on");
const text = (max: number, msg: string) => z.string().trim().max(max, msg).transform((v) => v || null);

export const questionSchema = z
  .object({
    title: z.string().trim().min(2, "질문을 2자 이상 적어주세요").max(40, "질문은 40자까지예요"),
    description: text(120, "설명은 120자까지예요"),
    category: z.enum(CATEGORY_IDS as unknown as [CategoryId, ...CategoryId[]], "카테고리를 골라 주세요"),
    qtype: z.enum(Object.keys(QTYPES) as [QType, ...QType[]], "유형을 골라 주세요"),
    topics: z.array(z.coerce.number().int().positive()).min(1, "주제를 하나 이상 골라 주세요").max(3, "주제는 3개까지예요"),
    series: z.string().transform((v) => (/^\d+$/.test(v) ? Number(v) : null)),
    max_items: z.coerce.number().int().min(1).max(10),
    item_noun: z.string().trim().max(10, "항목 이름은 10자까지예요").transform((v) => v || "항목"),
    placeholder: text(40, "입력칸 힌트는 40자까지예요"),
    opens_at: time,
    closes_at: time,
    is_sponsored: check,
    korea_pick_candidate: check,
  })
  .refine((v) => v.closes_at > v.opens_at, { message: "마감은 시작보다 뒤여야 해요", path: ["closes_at"] });
