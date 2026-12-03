import type { CategoryId } from "@/lib/categories";

/** 카테고리 도형 (viewBox 0 0 100 100). 색은 부모의 fill 또는 --cat */
export function ShapePaths({ category }: { category: CategoryId }) {
  switch (category) {
    case "memory":
      return <path d="M0 100V50A50 50 0 0 1 100 50V100Z" />;
    case "food":
      return (
        <>
          <circle cx="30" cy="30" r="27" />
          <circle cx="70" cy="30" r="27" />
          <circle cx="30" cy="70" r="27" />
          <circle cx="70" cy="70" r="27" />
        </>
      );
    case "daily":
      return <circle cx="50" cy="50" r="50" />;
    case "shop":
      return <path d="M24 6H76L100 94H0Z" />;
    case "hobby":
      return <rect x="16" y="16" width="68" height="68" rx="10" transform="rotate(45 50 50)" />;
  }
}

export function CategoryShape({ category, className, style }: { category: CategoryId; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className} style={style}>
      <ShapePaths category={category} />
    </svg>
  );
}
