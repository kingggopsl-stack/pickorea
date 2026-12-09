/**
 * v2.4 내 페이지 · 취향 요약 (N-06). 기존 데이터(내 답의 항목별 언급 수·순위)로 계산한다.
 * - 가장 많이 겹친 사람 = 내 항목 하나를 나 말고 적은 사람 수(mentions - 1)의 최댓값
 * - 나만 적은 항목 = 언급 1 이하
 * - 평균 내 항목 순위 = 순위가 있는(2명 이상 적은) 항목의 평균, 없으면 null
 * - 많이 답한 카테고리 = 카테고리별 답한 질문 수 (5개 모두, 0 포함)
 */
import { CATEGORY_IDS, type CategoryId } from "./categories";

export type TasteInput = {
  answered: number;
  lists: { ranks: { mentions: number; rank: number | null }[] }[];
  categories: CategoryId[];
};

export type TasteSummary = {
  answered: number;
  maxOverlap: number;
  alone: number;
  avgRank: number | null;
  byCategory: { id: CategoryId; count: number }[];
};

export function tasteSummary({ answered, lists, categories }: TasteInput): TasteSummary {
  const items = lists.flatMap((l) => l.ranks);
  const ranked = items.filter((r) => r.mentions >= 2 && r.rank != null).map((r) => r.rank!);
  const counts = new Map<CategoryId, number>();
  for (const c of categories) counts.set(c, (counts.get(c) ?? 0) + 1);
  return {
    answered,
    maxOverlap: items.reduce((m, r) => Math.max(m, r.mentions - 1), 0),
    alone: items.filter((r) => r.mentions <= 1).length,
    avgRank: ranked.length ? Math.round(ranked.reduce((a, b) => a + b, 0) / ranked.length) : null,
    byCategory: CATEGORY_IDS.map((id) => ({ id, count: counts.get(id) ?? 0 })).sort((a, b) => b.count - a.count),
  };
}
