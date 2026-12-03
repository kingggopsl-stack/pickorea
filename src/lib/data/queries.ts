import "server-only";
import { cache } from "react";
import { db } from "@/lib/supabase/server";
import { adminDb } from "@/lib/supabase/admin";
import type { Answer, AnswerItem, ItemRank, MyAnswer, Question, RankRow, Suggestion } from "./types";

const Q_COLS = "id, category, title, description, placeholder, item_noun, max_items, opens_at, closes_at";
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
  return must(await db().from("questions").select(Q_COLS).order("opens_at", { ascending: false }).limit(limit));
}

export const getQuestion = cache(async (id: number): Promise<Question | null> => {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return must(await db().from("questions").select(Q_COLS).eq("id", id).maybeSingle());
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

/** 이 기기에서 마지막으로 쓴 닉네임 (닉네임은 처음 한 번만 정한다) */
export async function myNickname(deviceId: string | null): Promise<string | null> {
  if (!deviceId) return null;
  const rows = must(
    await adminDb().from("answers").select("nickname").eq("device_id", deviceId).order("updated_at", { ascending: false }).limit(1),
  ) as { nickname: string }[];
  return rows[0]?.nickname ?? null;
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
