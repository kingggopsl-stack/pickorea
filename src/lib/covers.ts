import type { CategoryId } from "./categories";
import type { Question } from "./data/types";

/** C안 티켓 커버: cover_url 이 있으면 그것, 없으면 카테고리별 기본 캡슐 그래픽 (public/covers) */
const DEFAULT_COVER: Record<CategoryId, string> = {
  memory: "/covers/cap-blue.jpg",
  food: "/covers/cap-orange.jpg",
  daily: "/covers/cap-mint.jpg",
  shop: "/covers/cap-orange.jpg",
  hobby: "/covers/cap-violet.jpg",
};

export function coverOf(q: Pick<Question, "cover_url" | "category">): string {
  return q.cover_url || DEFAULT_COVER[q.category];
}
