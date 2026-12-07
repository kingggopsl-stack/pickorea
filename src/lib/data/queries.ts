import "server-only";
import { cache } from "react";
import { db } from "@/lib/supabase/server";
import { adminDb } from "@/lib/supabase/admin";
import type { Answer, AnswerItem, Device, ItemRank, Match, MyAnswer, Question, RankRow, SimilarItem, Suggestion, VaultStats } from "./types";

const Q_COLS =
  "id, category, title, description, placeholder, item_noun, max_items, opens_at, closes_at, qtype, is_sponsored, cover_url, topic:topics!questions_topic_id_fkey(name), series:series(name, weekday)";
const A_COLS = "id, question_id, nickname, note, like_count, created_at, answer_items(raw_text, position, item_id)";

type AnswerRow = Omit<Answer, "items"> & { answer_items: AnswerItem[] };

function toAnswer<T extends AnswerRow>(row: T): Omit<T, "answer_items"> & { items: AnswerItem[] } {
  const { answer_items, ...rest } = row;
  return { ...rest, items: [...(answer_items ?? [])].sort((a, b) => a.position - b.position) };
}

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ── 질문 ────────────────────────────────────────────────

/** 공개된 질문 전체 (진행 중 + 마감). 최근 공개 순 */
export async function listQuestions(limit = 40): Promise<Question[]> {
  return must(await db().from("questions").select(Q_COLS).order("opens_at", { ascending: false }).limit(limit)) as unknown as Question[];
}

export const getQuestion = cache(async (id: number): Promise<Question | null> => {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return must(await db().from("questions").select(Q_COLS).eq("id", id).maybeSingle()) as unknown as Question | null;
});

export async function answerCounts(ids: number[]): Promise<Map<number, number>> {
  if (ids.length === 0) return new Map();
  const rows = must(await db().from("question_stats").select("question_id, answer_count").in("question_id", ids));
  return new Map((rows as { question_id: number; answer_count: number }[]).map((r) => [r.question_id, r.answer_count]));
}

export const answerCount = cache(async (id: number) => (await answerCounts([id])).get(id) ?? 0);

/** 피드 카드 미리보기 (질문별 상위 3개, TOP 규칙과 같음) */
export async function previews(ids: number[]): Promise<Map<number, string[]>> {
  const out = new Map<number, string[]>();
  if (ids.length === 0) return out;
  const rows = must(await db().rpc("get_previews", { p_question_ids: ids, p_limit: 3 })) as {
    question_id: number;
    display_name: string;
  }[];
  for (const r of rows) out.set(r.question_id, [...(out.get(r.question_id) ?? []), r.display_name]);
  return out;
}

// ── 답변 ────────────────────────────────────────────────

export type AnswerSort = "latest" | "liked";

export async function listAnswers(questionId: number, sort: AnswerSort, limit = 50): Promise<Answer[]> {
  let q = db().from("answers").select(A_COLS).eq("question_id", questionId);
  q = sort === "liked" ? q.order("like_count", { ascending: false }).order("created_at", { ascending: false }) : q.order("created_at", { ascending: false });
  const rows = must(await q.limit(limit)) as AnswerRow[];
  return rows.map(toAnswer);
}

export const getAnswer = cache(async (id: string): Promise<Answer | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = must(await db().from("answers").select(A_COLS).eq("id", id).maybeSingle()) as AnswerRow | null;
  return row ? toAnswer(row) : null;
});

// ── 내 것 (device_id 기준, service_role) ─────────────────

const MY_COLS = `${A_COLS}, is_hidden, is_pending`;

export const getMyAnswer = cache(async (questionId: number, deviceId: string | null): Promise<MyAnswer | null> => {
  if (!deviceId) return null;
  const row = must(
    await adminDb().from("answers").select(MY_COLS).eq("question_id", questionId).eq("device_id", deviceId).maybeSingle(),
  ) as (AnswerRow & { is_hidden: boolean; is_pending: boolean }) | null;
  return row ? toAnswer(row) : null;
});

export type MyAnswerWithQuestion = MyAnswer & { question: Question };

export async function listMyAnswers(deviceId: string | null): Promise<MyAnswerWithQuestion[]> {
  if (!deviceId) return [];
  const rows = must(
    await adminDb()
      .from("answers")
      .select(`${MY_COLS}, question:questions(${Q_COLS})`)
      .eq("device_id", deviceId)
      .order("created_at", { ascending: false }),
  ) as unknown as (AnswerRow & { is_hidden: boolean; is_pending: boolean; question: Question })[];
  return rows.map(toAnswer);
}

/** 이 기기가 답한 질문 id (피드의 '참여함' 칩) */
export async function myQuestionIds(deviceId: string | null): Promise<Set<number>> {
  if (!deviceId) return new Set();
  const rows = must(await adminDb().from("answers").select("question_id").eq("device_id", deviceId)) as { question_id: number }[];
  return new Set(rows.map((r) => r.question_id));
}

/** 이 기기의 닉네임 (v2: devices 테이블, 없으면 자동 이름이 정해지기 전) */
export const getMyDevice = cache(async (deviceId: string | null): Promise<Device | null> => {
  if (!deviceId) return null;
  return must(
    await adminDb().from("devices").select("nickname, nickname_custom").eq("device_id", deviceId).maybeSingle(),
  ) as Device | null;
});

/** 이 기기가 답한 질문별 항목 id (홈·답변 탭의 "나와 n개 겹침" 칩) */
export const myItemsByQuestion = cache(async (deviceId: string | null): Promise<Map<number, Set<number>>> => {
  const out = new Map<number, Set<number>>();
  if (!deviceId) return out;
  const rows = must(
    await adminDb().from("answers").select("question_id, answer_items(item_id)").eq("device_id", deviceId),
  ) as { question_id: number; answer_items: { item_id: number }[] }[];
  for (const r of rows) out.set(r.question_id, new Set(r.answer_items.map((i) => i.item_id)));
  return out;
});

export async function vaultStats(deviceId: string | null): Promise<VaultStats> {
  if (!deviceId) return { questions: 0, items: 0, shared: 0 };
  return must(await adminDb().rpc("vault_stats", { p_device_id: deviceId })) as VaultStats;
}

export async function likedByMe(answerIds: string[], deviceId: string | null): Promise<Set<string>> {
  if (!deviceId || answerIds.length === 0) return new Set();
  const rows = must(
    await adminDb().from("likes").select("answer_id").eq("device_id", deviceId).in("answer_id", answerIds),
  ) as { answer_id: string }[];
  return new Set(rows.map((r) => r.answer_id));
}

// ── 집계 ────────────────────────────────────────────────

export async function getTop(questionId: number, limit = 20): Promise<RankRow[]> {
  return must(await db().rpc("get_top", { p_question_id: questionId, p_limit: limit })) as RankRow[];
}

/** 내 답의 항목별 순위. 보류 중인 내 답도 볼 수 있게 service_role 로 읽는다 */
export async function myItemRanks(answerId: string): Promise<ItemRank[]> {
  return must(await adminDb().rpc("answer_item_ranks", { p_answer_id: answerId })) as ItemRank[];
}

export async function searchItems(questionId: number, query: string): Promise<Suggestion[]> {
  return must(await db().rpc("search_items", { p_question_id: questionId, p_query: query })) as Suggestion[];
}

export async function findSimilarItem(questionId: number, text: string): Promise<SimilarItem | null> {
  const rows = must(await db().rpc("find_similar_item", { p_question_id: questionId, p_text: text })) as SimilarItem[];
  return rows[0] ?? null;
}

/** 의외의 선택: 언급 1~2명, 금칙어·신고 없음, 하루 단위 무작위 */
export async function getSurprises(questionId: number, limit = 4): Promise<RankRow[]> {
  const rows = must(await db().rpc("get_surprises", { p_question_id: questionId, p_limit: limit })) as Omit<RankRow, "rank">[];
  return rows.map((r) => ({ ...r, rank: 0 }));
}

/** 홈 '지금 인기': 최근 48시간 답변 수 */
export async function recentCounts(hours = 48): Promise<Map<number, number>> {
  const rows = must(await db().rpc("recent_answer_counts", { p_hours: hours })) as { question_id: number; recent: number }[];
  return new Map(rows.map((r) => [r.question_id, r.recent]));
}

/** 여러 답변을 한 번에 (취향 비교의 겹친 답 카드) */
export async function getAnswersByIds(ids: string[]): Promise<Answer[]> {
  if (ids.length === 0) return [];
  const rows = must(await db().from("answers").select(A_COLS).in("id", ids)) as AnswerRow[];
  const byId = new Map(rows.map((r) => [r.id, toAnswer(r)]));
  return ids.map((id) => byId.get(id)).filter((a): a is Answer => !!a);
}

/** C-01 나와 겹친 답: 겹친 사람 수 + 가장 많이 겹친 답 최대 3개 */
export async function myMatches(answerId: string, limit = 3): Promise<{ total: number; top: Match[] }> {
  const rows = must(await db().rpc("my_matches", { p_answer_id: answerId, p_limit: limit })) as {
    answer_id: string;
    overlap: number;
    matched_total: number;
  }[];
  const answers = await getAnswersByIds(rows.map((r) => r.answer_id));
  const overlap = new Map(rows.map((r) => [r.answer_id, r.overlap]));
  return { total: rows[0]?.matched_total ?? 0, top: answers.map((a) => ({ answer: a, overlap: overlap.get(a.id) ?? 0 })) };
}

/** 인기 답 (홈 벽돌 피드에 질문 카드와 섞는다): 최근 7일, 공감순 */
export async function listPopularAnswers(questionIds: number[], limit = 6): Promise<Answer[]> {
  if (questionIds.length === 0) return [];
  const since = new Date(Date.now() - 7 * 86400_000).toISOString();
  const rows = must(
    await db()
      .from("answers")
      .select(A_COLS)
      .in("question_id", questionIds)
      .gte("created_at", since)
      .gt("like_count", 0)
      .order("like_count", { ascending: false })
      .limit(limit),
  ) as AnswerRow[];
  return rows.map(toAnswer);
}
