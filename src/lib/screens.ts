import "server-only";
/**
 * 화면별 데이터. 페이지는 여기서 읽은 값을 variant 화면 컴포넌트에 넘기기만 한다.
 * 데이터·규칙이 한 곳이라 두 화면의 내용이 같다 (handoff §3).
 */
import {
  answerCount,
  answerCounts,
  getAnswer,
  getMyAnswer,
  getMyDevice,
  getQuestion,
  getSurprises,
  getTop,
  likedByMe,
  listAnswers,
  listMyAnswers,
  listPopularAnswers,
  listQuestions,
  myItemRanks,
  myItemsByQuestion,
  myMatches,
  recentCounts,
  vaultStats,
  type AnswerSort,
  type MyAnswerWithQuestion,
} from "@/lib/data/queries";
import { isOpen, type Answer, type ItemRank, type Match, type MyAnswer, type Question, type RankRow } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { TOP_MIN_ANSWERS } from "@/lib/format";

/** 나와 겹친 사람은 답변 2개부터 (그 전에는 "첫 번째로 적었어요") */
export const MATCH_MIN_ANSWERS = 2;

export type QuestionSummary = {
  question: Question;
  count: number;
  /** 결과 공개(답변 10개 이상)일 때만 상위 항목 */
  top: RankRow[];
  participated: boolean;
  open: boolean;
};

export type FeedEntry = { kind: "question"; q: QuestionSummary } | { kind: "answer"; answer: Answer; question: Question; overlap: number };

function overlapCount(items: Answer["items"], mine: Set<number> | undefined): number {
  if (!mine || mine.size === 0) return 0;
  return items.filter((i) => i.item_id != null && mine.has(i.item_id)).length;
}

// ── S1 홈 ───────────────────────────────────────────────

export type HomeData = {
  today: QuestionSummary | null;
  popular: FeedEntry[];
  fresh: QuestionSummary[];
  results: QuestionSummary[];
  /** 재방문자: 내가 답한 질문 중 결과가 공개된 것 1개 */
  resultReady: QuestionSummary | null;
  isReturning: boolean;
};

export async function loadHome(): Promise<HomeData> {
  const [questions, deviceId] = await Promise.all([listQuestions(), readDeviceId()]);
  const ids = questions.map((q) => q.id);
  const now = Date.now();
  const openIds = questions.filter((q) => isOpen(q, now)).map((q) => q.id);
  // 서로 기다릴 필요 없는 읽기는 한 번에 (DB 왕복 횟수 = 화면 대기 시간)
  const [counts, recent, mineItems, popularAnswers] = await Promise.all([
    answerCounts(ids),
    recentCounts(48),
    myItemsByQuestion(deviceId),
    listPopularAnswers(openIds, 3),
  ]);
  const count = (id: number) => counts.get(id) ?? 0;
  const resultIds = ids.filter((id) => count(id) >= TOP_MIN_ANSWERS);
  const tops = new Map<number, RankRow[]>(await Promise.all(resultIds.map(async (id) => [id, await getTop(id, 3)] as const)));

  const summary = (q: Question): QuestionSummary => ({
    question: q,
    count: count(q.id),
    top: tops.get(q.id) ?? [],
    participated: mineItems.has(q.id),
    open: isOpen(q, now),
  });
  const all = questions.map(summary);
  const open = all.filter((s) => s.open);
  const closed = all.filter((s) => !s.open);
  const [today, ...rest] = open;

  // 지금 인기: 48시간 답변 수 순. 인기 답 카드를 사이사이 섞는다
  const popularQs = [...rest].sort((a, b) => (recent.get(b.question.id) ?? 0) - (recent.get(a.question.id) ?? 0)).slice(0, 6);
  const qById = new Map(questions.map((q) => [q.id, q]));
  const popular: FeedEntry[] = [];
  popularQs.forEach((q, i) => {
    popular.push({ kind: "question", q });
    const a = popularAnswers[i];
    if (i % 2 === 1 && a) popular.push({ kind: "answer", answer: a, question: qById.get(a.question_id)!, overlap: overlapCount(a.items, mineItems.get(a.question_id)) });
  });

  const popularIds = new Set(popularQs.map((s) => s.question.id));
  const fresh = rest.filter((s) => !popularIds.has(s.question.id)).slice(0, 6);
  const results = closed.filter((s) => s.count >= TOP_MIN_ANSWERS).slice(0, 6);
  const resultReady = all.find((s) => s.participated && s.count >= TOP_MIN_ANSWERS && s.question.id !== today?.question.id) ?? null;

  return {
    today: today ?? null,
    popular,
    fresh,
    results,
    resultReady,
    isReturning: mineItems.size > 0,
  };
}

// ── S2 질문 상세 (공통 껍데기) ─────────────────────────

export type QuestionShellData = {
  question: Question;
  count: number;
  open: boolean;
  myAnswer: MyAnswer | null;
};

export async function loadQuestionShell(id: number): Promise<QuestionShellData | null> {
  const deviceId = await readDeviceId();
  const [question, count, myAnswer] = await Promise.all([getQuestion(id), answerCount(id), getMyAnswer(id, deviceId)]);
  if (!question) return null;
  return { question, count, open: isOpen(question), myAnswer };
}

// ── S2 답변 탭 ──────────────────────────────────────────

export type AnswersData = {
  question: Question;
  sort: AnswerSort;
  limit: number;
  myAnswer: MyAnswer | null;
  others: { answer: Answer; overlap: number }[];
  liked: Set<string>;
  canEdit: boolean;
  hasMore: boolean;
};

export async function loadAnswers(id: number, sort: AnswerSort, more: boolean): Promise<AnswersData> {
  const limit = more ? 200 : 50;
  const deviceId = await readDeviceId();
  const [question, answers, myAnswer] = await Promise.all([getQuestion(id), listAnswers(id, sort, limit), getMyAnswer(id, deviceId)]);
  const mine = new Set((myAnswer?.items ?? []).map((i) => i.item_id!).filter((x) => x != null));
  const others = answers.filter((a) => a.id !== myAnswer?.id).map((a) => ({ answer: a, overlap: overlapCount(a.items, mine) }));
  const liked = await likedByMe([...(myAnswer ? [myAnswer.id] : []), ...others.map((o) => o.answer.id)], deviceId);
  return { question: question!, sort, limit, myAnswer, others, liked, canEdit: isOpen(question!), hasMore: answers.length >= limit && limit < 200 };
}

// ── S2 결과 탭 ──────────────────────────────────────────

export type ResultData = {
  question: Question;
  count: number;
  /** 답변 10개부터 공개 */
  ready: boolean;
  top: RankRow[];
  first: RankRow | null;
  surprises: RankRow[];
  myItemIds: Set<number>;
};

export async function loadResult(id: number): Promise<ResultData> {
  const deviceId = await readDeviceId();
  // 공개 여부와 상관없이 한 번에 읽고, 10개 미만이면 버린다 (왕복 1번)
  const [question, count, myAnswer, allTop, allSurprises] = await Promise.all([
    getQuestion(id),
    answerCount(id),
    getMyAnswer(id, deviceId),
    getTop(id, 10),
    getSurprises(id, 4),
  ]);
  const ready = count >= TOP_MIN_ANSWERS;
  const top = ready ? allTop : [];
  return {
    question: question!,
    count,
    ready,
    top,
    first: top[0] ?? null,
    surprises: ready ? allSurprises : [],
    myItemIds: new Set((myAnswer?.items ?? []).map((i) => i.item_id!).filter((x) => x != null)),
  };
}

// ── S4 취향 비교 ────────────────────────────────────────

export type DoneData = {
  question: Question;
  myAnswer: MyAnswer;
  count: number;
  ranks: ItemRank[];
  /** 답변 2개 미만이면 null → "첫 번째로 적었어요" */
  matches: { total: number; top: Match[] } | null;
  nickname: string;
  nicknameCustom: boolean;
  edited: boolean;
  next: Question | null;
};

export async function loadDone(id: number, edited: boolean): Promise<DoneData | "no-question" | "no-answer"> {
  const deviceId = await readDeviceId();
  const [question, myAnswer, count, device, questions, mineItems] = await Promise.all([
    getQuestion(id),
    getMyAnswer(id, deviceId),
    answerCount(id),
    getMyDevice(deviceId),
    listQuestions(),
    myItemsByQuestion(deviceId),
  ]);
  if (!question) return "no-question";
  if (!myAnswer) return "no-answer";
  const visible = !myAnswer.is_hidden && !myAnswer.is_pending;
  const [ranks, matches] = await Promise.all([
    myItemRanks(myAnswer.id),
    visible && count >= MATCH_MIN_ANSWERS ? myMatches(myAnswer.id, 3) : Promise.resolve(null),
  ]);
  const next = questions.find((q) => q.id !== id && isOpen(q) && !mineItems.has(q.id)) ?? null;
  return {
    question,
    myAnswer,
    count,
    ranks,
    matches,
    nickname: device?.nickname ?? myAnswer.nickname,
    nicknameCustom: device?.nickname_custom ?? false,
    edited,
    next,
  };
}

// ── S6 보관함 ───────────────────────────────────────────

export type VaultData = {
  nickname: string | null;
  stats: { questions: number; items: number; shared: number };
  lists: (MyAnswerWithQuestion & { ranks: ItemRank[]; open: boolean })[];
  unanswered: QuestionSummary[];
};

export async function loadVault(): Promise<VaultData> {
  const deviceId = await readDeviceId();
  const [device, stats, answers, questions] = await Promise.all([getMyDevice(deviceId), vaultStats(deviceId), listMyAnswers(deviceId), listQuestions()]);
  const answered = new Set(answers.map((a) => a.question_id));
  const candidates = questions.filter((q) => isOpen(q) && !answered.has(q.id)).slice(0, 2);
  const [lists, counts] = await Promise.all([
    Promise.all(answers.slice(0, 30).map(async (a) => ({ ...a, ranks: await myItemRanks(a.id), open: isOpen(a.question) }))),
    answerCounts(candidates.map((q) => q.id)),
  ]);
  return {
    nickname: device?.nickname ?? null,
    stats,
    lists,
    unanswered: candidates.map((q) => ({ question: q, count: counts.get(q.id) ?? 0, top: [], participated: false, open: true })),
  };
}

// ── S5 답 상세 ──────────────────────────────────────────

export type AnswerDetailData = {
  answer: Answer;
  question: Question;
  count: number;
  top: RankRow[];
  myAnswer: MyAnswer | null;
  mine: boolean;
  liked: boolean;
  open: boolean;
  /** 내가 이미 답했으면 이 답과 겹친 항목 수 */
  overlap: number | null;
};

export async function loadAnswerDetail(answerId: string): Promise<AnswerDetailData | null> {
  const answer = await getAnswer(answerId);
  if (!answer) return null;
  const qid = answer.question_id;
  const deviceId = await readDeviceId();
  const [question, count, myAnswer, liked, allTop] = await Promise.all([
    getQuestion(qid),
    answerCount(qid),
    getMyAnswer(qid, deviceId),
    likedByMe([answer.id], deviceId),
    getTop(qid, 3),
  ]);
  if (!question) return null;
  const top = count >= TOP_MIN_ANSWERS ? allTop : [];
  const mine = myAnswer?.id === answer.id;
  const myIds = new Set((myAnswer?.items ?? []).map((i) => i.item_id!).filter((x) => x != null));
  return {
    answer,
    question,
    count,
    top,
    myAnswer,
    mine,
    liked: liked.has(answer.id),
    open: isOpen(question),
    overlap: myAnswer && !mine ? overlapCount(answer.items, myIds) : null,
  };
}
