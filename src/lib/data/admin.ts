import "server-only";
import { authClient } from "@/lib/supabase/auth";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { CATEGORY_IDS, type CategoryId } from "@/lib/categories";
import { addDays, kstDate, openOnDate, statusNow, type QType, type Status } from "@/lib/admin/question";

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
  const [metrics, reports, merges, picks] = await Promise.all([
    db.rpc("admin_real_metrics", { p_days: 8 }),
    db.rpc("admin_report_queue", { p_limit: 500 }),
    db.from("merge_candidates").select("id").eq("status", "pending").limit(1000),
    adminEditorPicks(active.map((q) => q.id)),
  ]);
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
    reports: must<unknown[]>(reports).length,
    merges: must<unknown[]>(merges).length,
    openBy: CATEGORY_IDS.map((id) => ({ id, count: open.filter((q) => q.category === id).length })),
  };
}
