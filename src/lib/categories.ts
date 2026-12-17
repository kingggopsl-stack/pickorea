export const CATEGORY_IDS = ["memory", "food", "daily", "shop", "hobby"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** 카테고리 이름(가안)과 도형. 색은 CSS 클래스 pk-cat-<id> 가 정한다. */
export const CATEGORIES: Record<CategoryId, { name: string; shape: string }> = {
  memory: { name: "추억과 취향", shape: "arch" },
  food: { name: "먹고 마시는 일상", shape: "flower" },
  daily: { name: "공감과 일상", shape: "circle" },
  shop: { name: "소비와 브랜드", shape: "trapezoid" },
  hobby: { name: "취미와 라이프스타일", shape: "diamond" },
};

/** 도형 색 (OG 이미지처럼 CSS 변수를 못 쓰는 곳용). design/ds/pickorea/tokens.json 라이트 값 */
export const CATEGORY_COLORS: Record<CategoryId, { soft: string; shape: string }> = {
  memory: { soft: "#CFE7FF", shape: "#3D6BF2" },
  food: { soft: "#FFE0CC", shape: "#F56B1F" },
  daily: { soft: "#C9F0E3", shape: "#10A57A" },
  shop: { soft: "#FFF0B3", shape: "#E3A600" },
  hobby: { soft: "#E2DAFF", shape: "#6E56F5" },
};

export function catClass(id: CategoryId) {
  return `pk-cat-${id}`;
}
