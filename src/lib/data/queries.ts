import "server-only";
import { cache } from "react";
import { db } from "@/lib/supabase/server";
import { adminDb } from "@/lib/supabase/admin";
import type { Answer, AnswerItem, Device, ItemRank, Match, MyAnswer, PickCard, PickDetail, Question, RankRow, SimilarItem, Suggestion, VaultStats } from "./types";

const Q_COLS =
  "id, category, title, description, placeholder, item_noun, max_items, opens_at, closes_at, qtype, is_sponsored, cover_url, topic:topics!questions_topic_id_fkey(name), series:series(name, weekday)";
const A_COLS = "id, question_id, nickname, note, like_count, created_at, source, answer_items(raw_text, position, item_id)";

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
  let q = db().from("answers").select(A_COLS).eq("question_id", questionId).order("source", { ascending: false }); // 에디터 픽은 맨 아래
  q = sort === "liked" ? q.order("like_count", { ascending: false }).order("created_at", { ascending: false }) : q.order("created_at", { ascending: false });
  const rows = must(await q.limit(limit)) as AnswerRow[];
  return rows.map(toAnswer);
}

export const getAnswer = cache(async (id: string): Promise<Answer | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = must(await db().from("answers").select(A_COLS).eq("id", id).maybeSingle()) as AnswerRow | null;
  return row ? toAnswer(row) : null;
});

// ── 내 것 (service_role) ─────────────────────────────────
// owned_answers = 이 기기로 쓴 답 + 이 기기가 연결된 회원의 다른 기기 답. 기기 연결로 내려간 중복 답은 뺀다.

const ownedAnswers = (deviceId: string) => adminDb().rpc("owned_answers", { p_device_id: deviceId });

const MY_COLS = `${A_COLS}, is_hidden, is_pending`;

export const getMyAnswer = cache(async (questionId: number, deviceId: string | null): Promise<MyAnswer | null> => {
  if (!deviceId) return null;
  const row = must(
    await ownedAnswers(deviceId).select(MY_COLS).eq("question_id", questionId).maybeSingle(),
  ) as unknown as (AnswerRow & { is_hidden: boolean; is_pending: boolean }) | null;
  return row ? toAnswer(row) : null;
});

export type MyAnswerWithQuestion = MyAnswer & { question: Question };

export async function listMyAnswers(deviceId: string | null): Promise<MyAnswerWithQuestion[]> {
  if (!deviceId) return [];
  const rows = must(
    await ownedAnswers(deviceId)
      .select(`${MY_COLS}, question:questions(${Q_COLS})`)
      .order("created_at", { ascending: false }),
  ) as unknown as (AnswerRow & { is_hidden: boolean; is_pending: boolean; question: Question })[];
  return rows.map(toAnswer);
}

/** 내가 답한 질문 id (피드의 '참여함' 칩) */
export async function myQuestionIds(deviceId: string | null): Promise<Set<number>> {
  if (!deviceId) return new Set();
  const rows = must(await ownedAnswers(deviceId).select("question_id")) as unknown as { question_id: number }[];
  return new Set(rows.map((r) => r.question_id));
}

/** 이 기기의 닉네임 (v2: devices 테이블, 없으면 자동 이름이 정해지기 전) */
export const getMyDevice = cache(async (deviceId: string | null): Promise<Device | null> => {
  if (!deviceId) return null;
  return must(
    await adminDb().from("devices").select("nickname, nickname_custom").eq("device_id", deviceId).maybeSingle(),
  ) as Device | null;
});

/** 내가 답한 질문별 항목 id (홈·답변 탭의 "나와 n개 겹침" 칩) */
export const myItemsByQuestion = cache(async (deviceId: string | null): Promise<Map<number, Set<number>>> => {
  const out = new Map<number, Set<number>>();
  if (!deviceId) return out;
  const rows = must(
    await ownedAnswers(deviceId).select("question_id, answer_items(item_id)"),
  ) as unknown as { question_id: number; answer_items: { item_id: number }[] }[];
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

/** 에디터 픽: 운영자가 고른 항목(순서대로)과 한마디. 순위에는 들어가지 않는다. 읽기 실패면 없음으로 본다 */
export async function getEditorPick(questionId: number): Promise<{ items: string[]; note: string | null } | null> {
  const { data, error } = await db().from("editor_picks").select("raw_text, position, note").eq("question_id", questionId).order("position");
  if (error || !data?.length) return null;
  const rows = data as { raw_text: string; position: number; note: string | null }[];
  return { items: rows.map((r) => r.raw_text), note: rows[0].note };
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

// ── v2.3 홈·질문 모음 ───────────────────────────────────
// 아래 읽기는 화면 장식(실시간 줄·+n 오늘·키워드·지정 질문)이라, DB 에 v2.3 SQL 이 아직 없거나 실패해도 홈은 뜨게 한다.

function soft<T>(fallback: T) {
  return (e: unknown): T => {
    console.warn("[v2.3 read]", (e as Error)?.message ?? e);
    return fallback;
  };
}

/** 한국 날짜 "2026-12-07" */
function kstDate(now = Date.now()): string {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 운영자가 오늘(한국 날짜)로 지정한 질문 id (questions.featured_on) */
export async function featuredQuestionId(): Promise<number | null> {
  return db()
    .from("questions")
    .select("id")
    .eq("featured_on", kstDate())
    .order("opens_at", { ascending: false })
    .limit(1)
    .then((r) => (r.error ? Promise.reject(r.error) : ((r.data as { id: number }[])[0]?.id ?? null)))
    .then((v) => v, soft<number | null>(null));
}

export type LiveStats = { active1h: number; answersToday: number };

/** 실시간 참여 줄: 최근 1시간 답한 기기 수 · 오늘 답변 수 */
export async function liveStats(): Promise<LiveStats | null> {
  return db()
    .rpc("live_stats")
    .then((r) => {
      if (r.error) return Promise.reject(r.error);
      const row = (r.data as { active_1h: number; answers_today: number }[])[0];
      return row ? { active1h: row.active_1h, answersToday: row.answers_today } : null;
    })
    .then((v) => v, soft<LiveStats | null>(null));
}

/** 질문별 오늘(한국 시간) 답변 수 ("+n 오늘") */
export async function todayCounts(): Promise<Map<number, number>> {
  return db()
    .rpc("today_answer_counts")
    .then((r) => (r.error ? Promise.reject(r.error) : new Map((r.data as { question_id: number; today: number }[]).map((x) => [x.question_id, x.today]))))
    .then((v) => v, soft(new Map<number, number>()));
}

export type TopicTrend = { slug: string; name: string; answers7d: number };

/** 많이 찾는 키워드: 최근 7일 그 주제 질문의 답변 수 순 */
export async function topicTrends(limit = 10): Promise<TopicTrend[]> {
  return db()
    .rpc("topic_trends", { p_limit: limit })
    .then((r) =>
      r.error
        ? Promise.reject(r.error)
        : (r.data as { slug: string; name: string; answers_7d: number }[]).map((x) => ({ slug: x.slug, name: x.name, answers7d: x.answers_7d })),
    )
    .then((v) => v, soft<TopicTrend[]>([]));
}

/** S8: 주제(slug)와 그 주제가 붙은 질문 id */
export async function topicWithQuestions(slug: string): Promise<{ name: string; questionIds: number[] } | null> {
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  const row = must(
    await db().from("topics").select("name, question_topics(question_id)").eq("slug", slug).maybeSingle(),
  ) as { name: string; question_topics: { question_id: number }[] } | null;
  return row ? { name: row.name, questionIds: row.question_topics.map((x) => x.question_id) } : null;
}

/** 티켓 번호: 이 질문에서 몇 번째 답인지 (공개 답 기준) */
export async function answerSeq(questionId: number, createdAt: string): Promise<number> {
  const r = await db().from("answers").select("id", { count: "exact", head: true }).eq("question_id", questionId).lte("created_at", createdAt);
  return r.error ? 0 : (r.count ?? 0);
}

/** 나와 겹친 사람 수만 (티켓 이미지) */
export async function matchTotal(answerId: string): Promise<number> {
  const rows = must(await db().rpc("my_matches", { p_answer_id: answerId, p_limit: 1 })) as { matched_total: number }[];
  return rows[0]?.matched_total ?? 0;
}

// ── v3 코리아픽 ─────────────────────────────────────────
// 발행된 편만 보인다 (RLS). questions 로 가는 FK 가 둘이라 이름을 적는다. 질문이 숨겨지면 그 편도 내린다

const PICK_Q = "id, category, title, opens_at, closes_at";
const PICK_COLS = `id, slug, title, pick_type, theme, segment, sample_n, as_of, is_sponsored, sponsor_name, cover_url, question:questions!korea_picks_question_id_fkey(${PICK_Q})`;

export async function listPicks(limit = 50): Promise<PickCard[]> {
  const rows = must(
    await db()
      .from("korea_picks")
      .select(`${PICK_COLS}, items:korea_pick_items(rank, headline)`)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(limit),
  ) as unknown as (Omit<PickCard, "question"> & { question: PickCard["question"] | null })[];
  return rows
    .filter((r): r is PickCard => r.question != null)
    .map((r) => ({ ...r, items: [...r.items].sort((a, b) => a.rank - b.rank) }));
}

/** 홈 매거진: 읽지 못해도 홈은 뜬다 */
export const homePicks = (limit: number) => listPicks(limit).catch(soft<PickCard[]>([]));

export const getPick = cache(async (slug: string): Promise<PickDetail | null> => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const row = must(
    await db()
      .from("korea_picks")
      .select(
        `${PICK_COLS}, subtitle, intro, surprise_items, next:questions!korea_picks_next_question_id_fkey(${PICK_Q}), items:korea_pick_items(rank, headline, body, image_url, picked_n, links, quote:answers(nickname, note))`,
      )
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle(),
  ) as unknown as PickDetail | null;
  if (!row?.question) return null;
  return { ...row, items: [...row.items].sort((a, b) => a.rank - b.rank) };
});
