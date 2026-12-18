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
  getEditorPick,
  getTop,
  likedByMe,
  listAnswers,
  listMyAnswers,
  answerSeq,
  featuredQuestionId,
  homePicks,
  listQuestions,
  liveStats,
  todayCounts,
  topicTrends,
  topicWithQuestions,
  myItemRanks,
  myItemsByQuestion,
  myMatches,
  recentCounts,
  vaultStats,
  type AnswerSort,
  type LiveStats,
  type MyAnswerWithQuestion,
  type TopicTrend,
} from "@/lib/data/queries";
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from "@/lib/categories";
import { isOpen, type Answer, type ItemRank, type Match, type MyAnswer, type PickCard, type Question, type RankRow } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { TOP_MIN_ANSWERS } from "@/lib/format";
import { tasteSummary, type TasteSummary } from "@/lib/taste";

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

function overlapCount(items: Answer["items"], mine: Set<number> | undefined): number {
  if (!mine || mine.size === 0) return 0;
  return items.filter((i) => i.item_id != null && mine.has(i.item_id)).length;
}

// ── S1 홈 (v2.3) ────────────────────────────────────────

export type CarouselSlot = "today" | "hot" | "new" | "closing";
export type HotEntry = { s: QuestionSummary; today: number };
export type HotTab = "all" | CategoryId;

export type HomeData = {
  live: LiveStats | null;
  /** 캐러셀: 오늘의 질문 / 인기 1위 / 새 질문 / 마감 임박 (후보가 없으면 그 슬롯 생략) */
  carousel: { slot: CarouselSlot; s: QuestionSummary }[];
  /** 지금 인기: 탭별 5개 (48시간 답변 순, 협찬 질문 제외) */
  hot: Record<HotTab, HotEntry[]>;
  /** 결과 나온 질문: 최신 마감순 6개 */
  results: ResultCard[];
  /** 코리아픽 매거진: 최신 5편 */
  picks: PickCard[];
  keywords: TopicTrend[];
  /** 재방문자: 내가 답한 질문 중 결과가 공개된 것 1개 */
  resultReady: QuestionSummary | null;
  isReturning: boolean;
};

const HOUR = 3600_000;

export async function loadHome(): Promise<HomeData> {
  const [questions, deviceId] = await Promise.all([listQuestions(), readDeviceId()]);
  const ids = questions.map((q) => q.id);
  const now = Date.now();
  // 서로 기다릴 필요 없는 읽기는 한 번에 (DB 왕복 횟수 = 화면 대기 시간)
  const [counts, recent48, recent24, today, mineItems, featuredId, live, keywords, picks] = await Promise.all([
    answerCounts(ids),
    recentCounts(48),
    recentCounts(24),
    todayCounts(),
    myItemsByQuestion(deviceId),
    featuredQuestionId(),
    liveStats(),
    topicTrends(10),
    homePicks(5),
  ]);
  const count = (id: number) => counts.get(id) ?? 0;
  // 상위 항목은 진행 중 질문(카드 미리보기)과 결과 나온 질문 6개에만 쓴다
  const ready = questions.filter((q) => isResultReady(q, count(q.id), now)).sort(byClosedDesc).slice(0, 6);
  const topIds = [...questions.filter((q) => isOpen(q, now) && count(q.id) >= TOP_MIN_ANSWERS), ...ready].map((q) => q.id);
  const tops = new Map<number, RankRow[]>(await Promise.all(topIds.map(async (id) => [id, await getTop(id, 3)] as const)));
  const results = ready.flatMap((q): ResultCard[] => {
    const first = tops.get(q.id)?.[0];
    return first ? [{ question: q, count: count(q.id), first, mine: null }] : [];
  });

  const summary = (q: Question): QuestionSummary => ({
    question: q,
    count: count(q.id),
    top: tops.get(q.id) ?? [],
    participated: mineItems.has(q.id),
    open: isOpen(q, now),
  });
  const all = questions.map(summary);
  const open = all.filter((s) => s.open); // 최근 공개 순

  // 캐러셀: 같은 질문이 겹치면 다음 후보
  const used = new Set<number>();
  const carousel: HomeData["carousel"] = [];
  const take = (slot: CarouselSlot, cands: QuestionSummary[]) => {
    const s = cands.find((c) => !used.has(c.question.id));
    if (s) {
      used.add(s.question.id);
      carousel.push({ slot, s });
    }
  };
  take("today", [...open.filter((s) => s.question.id === featuredId), ...open]);
  take("hot", [...open].filter((s) => (recent24.get(s.question.id) ?? 0) > 0).sort((a, b) => (recent24.get(b.question.id) ?? 0) - (recent24.get(a.question.id) ?? 0)));
  take("new", open);
  take(
    "closing",
    open
      .filter((s) => new Date(s.question.closes_at).getTime() - now <= 24 * HOUR)
      .sort((a, b) => new Date(a.question.closes_at).getTime() - new Date(b.question.closes_at).getTime()),
  );

  // 지금 인기: 48시간 답변 수 순 (같으면 전체 답변 수), 협찬 질문은 넣지 않는다
  const ranked = open
    .filter((s) => !s.question.is_sponsored)
    .sort((a, b) => (recent48.get(b.question.id) ?? 0) - (recent48.get(a.question.id) ?? 0) || b.count - a.count)
    .map((s) => ({ s, today: today.get(s.question.id) ?? 0 }));
  const hot = { all: ranked.slice(0, 5) } as HomeData["hot"];
  for (const c of CATEGORY_IDS) hot[c] = ranked.filter((e) => e.s.question.category === c).slice(0, 5);

  const resultReady = all.find((s) => s.participated && !s.open && s.count >= TOP_MIN_ANSWERS) ?? null;

  return { live, carousel, hot, results, picks, keywords, resultReady, isReturning: mineItems.size > 0 };
}

// ── S8 둘러보기 (v2.4 칩 한 줄) ─────────────────────────

export type BrowseItem = { s: QuestionSummary; recent48: number };
export type BrowseData = { items: BrowseItem[] };

/** 열린 질문 전체를 한 번에 읽는다. 카테고리 칩·정렬은 화면 안에서 바꾼다 (서버 왕복 없음) */
export async function loadBrowse(): Promise<BrowseData> {
  const [questions, deviceId] = await Promise.all([listQuestions(200), readDeviceId()]);
  const now = Date.now();
  const open = questions.filter((q) => isOpen(q, now));
  const ids = open.map((q) => q.id);
  const [counts, recent48, mine] = await Promise.all([answerCounts(ids), recentCounts(48), myItemsByQuestion(deviceId)]);
  const tops = new Map<number, RankRow[]>(
    await Promise.all(open.filter((q) => (counts.get(q.id) ?? 0) >= TOP_MIN_ANSWERS).map(async (q) => [q.id, await getTop(q.id, 2)] as const)),
  );
  return {
    items: open.map((q) => ({
      s: { question: q, count: counts.get(q.id) ?? 0, top: tops.get(q.id) ?? [], participated: mine.has(q.id), open: true },
      recent48: recent48.get(q.id) ?? 0,
    })),
  };
}

// ── 키워드 질문 모음 /t/[slug] ──────────────────────────

export type ListStatus = "open" | "closed";
export type QuestionListData = {
  /** 주제 topic slug */
  kind: "topic";
  key: string;
  name: string;
  status: ListStatus;
  counts: Record<ListStatus, number>;
  items: QuestionSummary[];
};

export async function loadTopicList(slug: string, status: ListStatus): Promise<QuestionListData | null> {
  const [questions, deviceId, topic] = await Promise.all([listQuestions(200), readDeviceId(), topicWithQuestions(slug)]);
  if (!topic) return null;
  const set = new Set(topic.questionIds);
  const picked = questions.filter((q) => set.has(q.id));

  const now = Date.now();
  const ids = picked.map((q) => q.id);
  const [counts, mine] = await Promise.all([answerCounts(ids), myItemsByQuestion(deviceId)]);
  const inTab = picked.filter((q) => (status === "open" ? isOpen(q, now) : !isOpen(q, now) && new Date(q.opens_at).getTime() <= now));
  const tops = new Map<number, RankRow[]>(
    await Promise.all(inTab.filter((q) => (counts.get(q.id) ?? 0) >= TOP_MIN_ANSWERS).map(async (q) => [q.id, await getTop(q.id, 2)] as const)),
  );
  const openCount = picked.filter((q) => isOpen(q, now)).length;
  return {
    kind: "topic",
    key: slug,
    name: `#${topic.name}`,
    status,
    counts: { open: openCount, closed: picked.length - openCount },
    items: inTab.map((q) => ({ question: q, count: counts.get(q.id) ?? 0, top: tops.get(q.id) ?? [], participated: mine.has(q.id), open: isOpen(q, now) })),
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

export async function loadAnswers(id: number, sort: AnswerSort, more: boolean): Promise<AnswersData | null> {
  const limit = more ? 200 : 50;
  const deviceId = await readDeviceId();
  const [question, answers, myAnswer] = await Promise.all([getQuestion(id), listAnswers(id, sort, limit), getMyAnswer(id, deviceId)]);
  if (!question) return null;
  const mine = new Set((myAnswer?.items ?? []).map((i) => i.item_id!).filter((x) => x != null));
  const others = answers.filter((a) => a.id !== myAnswer?.id).map((a) => ({ answer: a, overlap: overlapCount(a.items, mine) }));
  const liked = await likedByMe([...(myAnswer ? [myAnswer.id] : []), ...others.map((o) => o.answer.id)], deviceId);
  return { question, sort, limit, myAnswer, others, liked, canEdit: isOpen(question), hasMore: answers.length >= limit && limit < 200 };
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
  /** 운영자가 고른 답. 10개 미만이면 펼쳐 보이고, 10개 이상이면 순위 아래 접힌 칸 */
  editorPick: { items: string[]; note: string | null } | null;
};

export async function loadResult(id: number): Promise<ResultData | null> {
  const deviceId = await readDeviceId();
  // 공개 여부와 상관없이 한 번에 읽고, 10개 미만이면 버린다 (왕복 1번)
  const [question, count, myAnswer, allTop, allSurprises, editorPick] = await Promise.all([
    getQuestion(id),
    answerCount(id),
    getMyAnswer(id, deviceId),
    getTop(id, 10),
    getSurprises(id, 4),
    getEditorPick(id),
  ]);
  if (!question) return null;
  const ready = count >= TOP_MIN_ANSWERS;
  const top = ready ? allTop : [];
  return {
    question,
    count,
    ready,
    top,
    first: top[0] ?? null,
    surprises: ready ? allSurprises : [],
    myItemIds: new Set((myAnswer?.items ?? []).map((i) => i.item_id!).filter((x) => x != null)),
    editorPick,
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
  /** 티켓 번호: 이 질문의 몇 번째 답 */
  seq: number;
  /** 1위 항목의 언급 수 (내 항목 막대의 기준) */
  topMentions: number;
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
  const [ranks, matches, seq, top1] = await Promise.all([
    myItemRanks(myAnswer.id),
    visible && count >= MATCH_MIN_ANSWERS ? myMatches(myAnswer.id, 3) : Promise.resolve(null),
    visible ? answerSeq(id, myAnswer.created_at) : Promise.resolve(0),
    getTop(id, 1),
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
    seq,
    topMentions: top1[0]?.mentions ?? 0,
    edited,
    next,
  };
}

// ── S6 보관함 ───────────────────────────────────────────

export type VaultData = {
  nickname: string | null;
  stats: { questions: number; items: number; shared: number };
  /** shared = 내 항목 중 남도 적은 항목 수 */
  lists: (MyAnswerWithQuestion & { ranks: ItemRank[]; open: boolean; shared: number })[];
  unanswered: QuestionSummary[];
  /** 내가 답한 질문 중 결과가 나온 질문 id (하단 탭 빨간 점과 같은 판정) */
  readyIds: number[];
  /** 취향 요약 (항목 수치는 최근 30개 답 기준, 카테고리는 모든 답) */
  taste: TasteSummary;
};

export async function loadVault(): Promise<VaultData> {
  const deviceId = await readDeviceId();
  const [device, stats, answers, questions] = await Promise.all([getMyDevice(deviceId), vaultStats(deviceId), listMyAnswers(deviceId), listQuestions()]);
  const answered = new Set(answers.map((a) => a.question_id));
  const now = Date.now();
  const candidates = questions.filter((q) => isOpen(q, now) && !answered.has(q.id)).slice(0, 2);
  const closed = answers.map((a) => a.question).filter((q) => !isOpen(q, now));
  const [lists, counts] = await Promise.all([
    Promise.all(
      answers.slice(0, 30).map(async (a) => {
        const ranks = await myItemRanks(a.id);
        return { ...a, ranks, open: isOpen(a.question), shared: ranks.filter((r) => r.mentions >= 2).length };
      }),
    ),
    answerCounts([...candidates, ...closed].map((q) => q.id)),
  ]);
  return {
    nickname: device?.nickname ?? null,
    stats,
    lists,
    unanswered: candidates.map((q) => ({ question: q, count: counts.get(q.id) ?? 0, top: [], participated: false, open: true })),
    readyIds: closed.filter((q) => isResultReady(q, counts.get(q.id) ?? 0, now)).map((q) => q.id),
    taste: tasteSummary({ answered: stats.questions, lists, categories: answers.map((a) => a.question.category) }),
  };
}

// ── 설정 (v2.4) ─────────────────────────────────────────

export async function loadSettings(): Promise<{ nickname: string | null }> {
  const device = await getMyDevice(await readDeviceId());
  return { nickname: device?.nickname ?? null };
}

// ── 둘러보기 › 결과 나옴 (옛 결과 탭) ────────────────────

export type ResultCard = {
  question: Question;
  count: number;
  first: RankRow;
  /** 내 답이 있으면 항목별 순위 (rank null = 나만) */
  mine: { name: string; rank: number | null }[] | null;
};
/** 마감된 전체 결과 최신 마감순 40개 (카테고리 칩은 화면 안에서 거른다) */
export type ClosedData = { items: ResultCard[] };

/** 결과 공개 = 마감 + 답변 10개 이상 (홈 resultReady 와 같은 규칙) */
function isResultReady(q: Question, count: number, now: number): boolean {
  return !isOpen(q, now) && new Date(q.opens_at).getTime() <= now && count >= TOP_MIN_ANSWERS;
}

async function myReadyAnswers(deviceId: string | null, now: number) {
  const answers = await listMyAnswers(deviceId);
  const closed = answers.filter((a) => !isOpen(a.question, now));
  const counts = await answerCounts(closed.map((a) => a.question_id));
  return { answers: closed.filter((a) => isResultReady(a.question, counts.get(a.question_id) ?? 0, now)), counts };
}

/** 하단 메뉴 빨간 점용: 내가 답한 질문 중 결과가 나온 질문 id (최신 마감순) */
export async function loadMyResultIds(): Promise<number[]> {
  const deviceId = await readDeviceId();
  const { answers } = await myReadyAnswers(deviceId, Date.now());
  return answers.map((a) => a.question).sort(byClosedDesc).map((q) => q.id);
}

const byClosedDesc = (a: Question, b: Question) => new Date(b.closes_at).getTime() - new Date(a.closes_at).getTime();

/** 결과 나온 질문 전체. 내가 답했으면 내 항목 순위도 함께 */
export async function loadClosed(): Promise<ClosedData> {
  const now = Date.now();
  const deviceId = await readDeviceId();
  const [mine, questions] = await Promise.all([listMyAnswers(deviceId), listQuestions(200)]);
  const myByQ = new Map(mine.map((a) => [a.question_id, a]));
  const closed = questions.filter((q) => !isOpen(q, now));
  const counts = await answerCounts(closed.map((q) => q.id));
  const ready = closed.filter((q) => isResultReady(q, counts.get(q.id) ?? 0, now)).sort(byClosedDesc).slice(0, 40);
  const cards = await Promise.all(
    ready.map(async (q): Promise<ResultCard | null> => {
      const a = myByQ.get(q.id);
      const [top, ranks] = await Promise.all([getTop(q.id, 1), a ? myItemRanks(a.id) : Promise.resolve(null)]);
      if (!top[0]) return null;
      return {
        question: q,
        count: counts.get(q.id) ?? 0,
        first: top[0],
        mine: ranks
          ? [...ranks]
              .sort((x, y) => x.item_position - y.item_position)
              .map((r) => ({ name: r.raw_text, rank: r.mentions <= 1 || r.rank == null ? null : r.rank }))
          : null,
      };
    }),
  );
  return { items: cards.filter((c) => c != null) };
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
