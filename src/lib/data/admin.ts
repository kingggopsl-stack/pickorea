import "server-only";
import { authClient } from "@/lib/supabase/auth";
import { db } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { CATEGORY_IDS, type CategoryId } from "@/lib/categories";
import { addDays, kstDate, openOnDate, statusNow, type QType, type Status } from "@/lib/admin/question";
import { questionNow, type AdminPick, type Quote } from "@/lib/admin/pick";
import { answerCount, getSurprises, getTop } from "./queries";
import type { RankRow } from "./types";

/** 관리자 화면 읽기. 모두 로그인한 관리자의 세션으로 읽는다 (RLS is_admin()) */

export type AdminQuestion = {
  id: number;
  title: string;
  description: string | null;
  category: CategoryId;
  qtype: QType;
  status: Status;
  opens_at: string;
  closes_at: string;
  featured_on: string | null;
  placeholder: string | null;
  item_noun: string;
  max_items: number;
  is_sponsored: boolean;
  korea_pick_candidate: boolean;
  series_id: number | null;
  topic_id: number | null;
};
export type EditorPick = { answerId: string; items: string[]; note: string | null };

const COLS =
  "id, title, description, category, qtype, status, opens_at, closes_at, featured_on, placeholder, item_noun, max_items, is_sponsored, korea_pick_candidate, series_id, topic_id";

async function session() {
  await requireAdmin();
  return authClient();
}

function must<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** 모든 질문 (최근 여는 순). status 는 지금 시각 기준으로 바꿔 준다 */
export async function adminQuestions(): Promise<AdminQuestion[]> {
  const db = await session();
  const rows = must<AdminQuestion[]>(await db.from("questions").select(COLS).order("opens_at", { ascending: false }).limit(1000));
  return rows.map((q) => ({ ...q, status: statusNow(q) }));
}

export async function adminQuestion(id: number): Promise<(AdminQuestion & { topicIds: number[] }) | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const db = await session();
  const [q, t] = await Promise.all([
    db.from("questions").select(COLS).eq("id", id).maybeSingle(),
    db.from("question_topics").select("topic_id").eq("question_id", id),
  ]);
  const row = must<AdminQuestion | null>(q);
  const topics = must<{ topic_id: number }[]>(t).map((x) => x.topic_id);
  // 첫 주제(대표)를 맨 앞에
  const topicIds = topics.sort((a, b) => Number(b === row?.topic_id) - Number(a === row?.topic_id));
  return row && { ...row, status: statusNow(row), topicIds };
}

export type Choice = { id: number; name: string };
export async function adminChoices(): Promise<{ topics: Choice[]; series: Choice[] }> {
  const db = await session();
  const [topics, series] = await Promise.all([db.from("topics").select("id, name").order("id"), db.from("series").select("id, name").order("id")]);
  return { topics: must(topics), series: must(series) };
}

export async function adminAnswerCounts(ids: number[]): Promise<Map<number, number>> {
  if (!ids.length) return new Map();
  const db = await session();
  const rows = must<{ question_id: number; answer_count: number }[]>(await db.from("question_stats").select("question_id, answer_count").in("question_id", ids));
  return new Map(rows.map((r) => [r.question_id, r.answer_count]));
}

/** 질문별 에디터 픽. 관리자마다 하나씩 넣을 수 있지만 user_id 는 읽을 수 없어 질문당 하나만 돌려준다 (지금 관리자는 1명) */
export async function adminEditorPicks(ids: number[]): Promise<Map<number, EditorPick>> {
  const out = new Map<number, EditorPick>();
  if (!ids.length) return out;
  const db = await session();
  const rows = must<{ question_id: number; answer_id: string; raw_text: string; position: number; note: string | null }[]>(
    await db.from("editor_picks").select("question_id, answer_id, raw_text, position, note").in("question_id", ids).order("position"),
  );
  for (const r of rows) {
    const p = out.get(r.question_id) ?? { answerId: r.answer_id, items: [], note: r.note };
    if (p.answerId === r.answer_id) p.items.push(r.raw_text);
    out.set(r.question_id, p);
  }
  return out;
}

export type Metric = { day: string | null; answers: number; participants: number; new_devices: number; new_members: number };
export const CATEGORY_MIN = 8;

export async function adminDashboard() {
  const questions = await adminQuestions();
  const db = await session();
  const active = questions.filter((q) => q.status === "open" || q.status === "scheduled");
  const [metrics, reports, merges, picks, written] = await Promise.all([
    db.rpc("admin_real_metrics", { p_days: 8 }),
    db.rpc("admin_report_queue", { p_limit: 500 }),
    db.rpc("admin_merge_queue", { p_limit: 500 }),
    adminEditorPicks(active.map((q) => q.id)),
    db.from("korea_picks").select("question_id, status").limit(1000),
  ]);
  const koreaPicks = must<{ question_id: number; status: string }[]>(written);
  const days = must<Metric[]>(metrics).filter((m) => m.day !== null);
  const today = kstDate();
  const tomorrow = addDays(today, 1);
  const featured = (d: string) => questions.find((q) => q.featured_on === d && openOnDate(q, d)) ?? null;
  const scheduled = questions.filter((q) => q.status === "scheduled");
  const open = questions.filter((q) => q.status === "open");
  return {
    today,
    days: days.slice(-7),
    now: days.at(-1)!,
    yesterday: days.at(-2)!,
    featuredToday: featured(today),
    featuredTomorrow: featured(tomorrow),
    scheduled: scheduled.length,
    scheduledDays: new Set(scheduled.map((q) => kstDate(q.opens_at))).size,
    emptyPicks: active.filter((q) => !picks.has(q.id)).length,
    reports: reports.error ? 0 : must<unknown[]>(reports).length,
    // 신고·병합 함수가 DB 에 없으면(beta_moderation.sql 실행 전) 0 으로 본다
    merges: merges.error ? 0 : must<unknown[]>(merges).length,
    pickDrafts: koreaPicks.filter((p) => p.status === "draft").length,
    pickCandidates: questions.filter((q) => q.status === "closed" && q.korea_pick_candidate && !koreaPicks.some((p) => p.question_id === q.id)).length,
    openBy: CATEGORY_IDS.map((id) => ({ id, count: open.filter((q) => q.category === id).length })),
  };
}

// ── 코리아픽 ────────────────────────────────────────────

const PICK_Q = "id, category, title, status, opens_at, closes_at";
const pickCols = (items: string) =>
  `id, slug, status, published_at, sample_n, as_of, pick_type, theme, title, subtitle, intro, next_question_id, is_sponsored, sponsor_name, cover_url, surprise_items, question:questions!korea_picks_question_id_fkey(${PICK_Q}), next:questions!korea_picks_next_question_id_fkey(${PICK_Q}), items:korea_pick_items(${items})`;

type PickRow = Omit<AdminPick, "picked" | "items" | "subtitle" | "intro" | "sponsor_name"> & {
  subtitle: string | null;
  intro: string | null;
  sponsor_name: string | null;
  items: (Omit<AdminPick["items"][number], "body"> & { rank: number; body: string | null; picked_n: number | null })[];
};

function toPick(r: PickRow): AdminPick {
  const rows = [...r.items].sort((a, b) => a.rank - b.rank);
  return {
    ...r,
    subtitle: r.subtitle ?? "",
    intro: r.intro ?? "",
    sponsor_name: r.sponsor_name ?? "",
    question: questionNow(r.question),
    next: r.next && questionNow(r.next),
    picked: Object.fromEntries(rows.map((i) => [i.rank, i.picked_n])),
    items: rows.map((i) => ({ item_id: i.item_id, headline: i.headline, body: i.body ?? "", quote_answer_id: i.quote_answer_id, image_url: i.image_url, links: i.links })),
  };
}
const ITEM_COLS = "rank, item_id, headline, body, quote_answer_id, links, image_url, picked_n";

/** 모든 편. 초안이 먼저, 그다음 최근 발행 순 */
export async function adminPicks(): Promise<AdminPick[]> {
  const db = await session();
  const rows = must<PickRow[]>(await db.from("korea_picks").select(pickCols(ITEM_COLS)).order("id", { ascending: false }).limit(500)).map(toPick);
  const key = (p: AdminPick) => (p.status === "draft" ? Infinity : Date.parse(p.published_at!));
  return rows.sort((a, b) => (key(a) === key(b) ? 0 : key(b) - key(a)));
}

export async function adminPick(id: number): Promise<AdminPick | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const db = await session();
  const row = must<PickRow | null>(await db.from("korea_picks").select(pickCols(ITEM_COLS)).eq("id", id).maybeSingle());
  return row && toPick(row);
}

/** 작성에 쓰는 실제 답: 답 수, 순위, 한두 명만 적은 항목, 인용할 수 있는 한마디. 사이트에 보이는 답만 읽는다 (에디터 픽·숨긴 답 제외) */
export async function pickMaterial(questionId: number): Promise<{ count: number; top: RankRow[]; surprises: string[]; quotes: Quote[] }> {
  await requireAdmin();
  const [count, top, surprises, notes] = await Promise.all([
    answerCount(questionId),
    getTop(questionId, 10),
    getSurprises(questionId, 20),
    db()
      .from("answers")
      .select("id, nickname, note, answer_items(item_id)")
      .eq("question_id", questionId)
      .eq("source", "user")
      .not("note", "is", null)
      .order("like_count", { ascending: false })
      .limit(1000),
  ]);
  const quotes = must<{ id: string; nickname: string; note: string; answer_items: { item_id: number }[] }[]>(notes);
  return {
    count,
    top,
    surprises: surprises.map((s) => s.display_name),
    quotes: quotes.map(({ answer_items, ...q }) => ({ ...q, itemIds: answer_items.map((i) => i.item_id) })),
  };
}

// ── 신고·병합 ───────────────────────────────────────────

export type ReportRow = {
  answer_id: string;
  question_id: number;
  question_title: string;
  nickname: string;
  note: string | null;
  items: string[];
  source: string;
  is_hidden: boolean;
  is_pending: boolean;
  reports: number;
  reasons: string[];
  first_reported_at: string | null;
  last_reported_at: string | null;
  reviewed_at: string | null;
  created_at: string;
};
export type MergeRow = {
  id: number;
  question_id: number;
  question_title: string;
  question_closed: boolean;
  similarity: number;
  a_id: number;
  a_name: string;
  a_mentions: number;
  a_spellings: string[];
  b_id: number;
  b_name: string;
  b_mentions: number;
  b_spellings: string[];
  keep_a: boolean;
};
export type MergeDone = { id: number; status: "merged" | "kept"; decided_at: string | null; a: string; b: string; question: string };

/** DB 에 신고·병합 함수가 아직 없으면(beta_moderation.sql 실행 전) null */
const missing = (e: { message: string; code?: string } | null) => !!e && (e.code === "PGRST202" || /Could not find the function|does not exist/.test(e.message));

export async function adminReports(state: "open" | "done"): Promise<ReportRow[] | null> {
  const db = await session();
  const res = await db.rpc("admin_report_queue", { p_state: state, p_limit: 200 });
  if (missing(res.error)) return null;
  return must<ReportRow[]>(res);
}

export async function adminMerges(): Promise<MergeRow[] | null> {
  const db = await session();
  const res = await db.rpc("admin_merge_queue", { p_limit: 200 });
  if (missing(res.error)) return null;
  return must<MergeRow[]>(res);
}

/** 최근 처리한 병합 후보 50쌍 */
export async function adminMergesDone(): Promise<MergeDone[]> {
  const db = await session();
  const rows = must<{ id: number; status: "merged" | "kept"; decided_at: string | null; a: { display_name: string } | null; b: { display_name: string } | null; question: { title: string } | null }[]>(
    await db
      .from("merge_candidates")
      .select("id, status, decided_at, a:items!merge_candidates_item_a_fkey(display_name), b:items!merge_candidates_item_b_fkey(display_name), question:questions(title)")
      .neq("status", "pending")
      .order("decided_at", { ascending: false })
      .limit(50),
  );
  return rows.map((r) => ({ id: r.id, status: r.status, decided_at: r.decided_at, a: r.a?.display_name ?? "", b: r.b?.display_name ?? "", question: r.question?.title ?? "" }));
}
