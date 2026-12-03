import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { CategoryShape } from "./CategoryShape";

type Variant = "default" | "on-soft" | "mine" | "sponsor" | "quiet";

export function Chip({ variant = "default", children, className = "" }: { variant?: Variant; children: React.ReactNode; className?: string }) {
  const v = variant === "default" ? "" : `pk-chip-${variant}`;
  return <span className={`pk-chip ${v} ${className}`}>{children}</span>;
}

/** 카테고리 칩: 도형 아이콘 + 이름 (색만으로 구분하지 않는다) */
export function CategoryChip({ category, onSoft = false }: { category: CategoryId; onSoft?: boolean }) {
  return (
    <Chip variant={onSoft ? "on-soft" : "default"}>
      <CategoryShape category={category} />
      {CATEGORIES[category].name}
    </Chip>
  );
}
