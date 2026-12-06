import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { CATEGORIES, CATEGORY_COLORS, type CategoryId } from "@/lib/categories";

/** OG·카드 이미지용 폰트 (satori는 woff2를 못 읽어서 public/fonts 의 TTF 서브셋을 쓴다) */
let fontsPromise: Promise<{ name: string; data: Buffer; weight: 600 | 700 | 800; style: "normal" }[]> | null = null;
export function ogFonts() {
  fontsPromise ??= Promise.all(
    ([
      ["SemiBold", 600],
      ["Bold", 700],
      ["ExtraBold", 800],
    ] as const).map(async ([file, weight]) => ({
      name: "Pretendard",
      data: await readFile(path.join(process.cwd(), "public/fonts", `Pretendard-${file}.ttf`)),
      weight,
      style: "normal" as const,
    })),
  );
  return fontsPromise;
}

export const INK = "#1A1A1A";
export const INK_MUTED = "#5E5A53";
export const PICK = "#FF4B3E";

export function Shape({ category, size, style }: { category: CategoryId; size: number; style?: React.CSSProperties }) {
  const fill = CATEGORY_COLORS[category].shape;
  const inner = {
    memory: <path d="M0 100V50A50 50 0 0 1 100 50V100Z" fill={fill} />,
    food: (
      <g fill={fill}>
        <circle cx="30" cy="30" r="27" />
        <circle cx="70" cy="30" r="27" />
        <circle cx="30" cy="70" r="27" />
        <circle cx="70" cy="70" r="27" />
      </g>
    ),
    daily: <circle cx="50" cy="50" r="50" fill={fill} />,
    shop: <path d="M24 6H76L100 94H0Z" fill={fill} />,
    hobby: <path d="M50 4.3L95.7 50 50 95.7 4.3 50Z" fill={fill} />,
  }[category];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={style}>
      {inner}
    </svg>
  );
}

export function CategoryPill({ category, scale }: { category: CategoryId; scale: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10 * scale,
        height: 44 * scale,
        padding: `0 ${20 * scale}px`,
        border: `${2 * scale}px solid ${INK}`,
        borderRadius: 999,
        alignSelf: "flex-start",
        fontSize: 22 * scale,
        fontWeight: 600,
      }}
    >
      <Shape category={category} size={22 * scale} />
      {CATEGORIES[category].name}
    </div>
  );
}

export function WordmarkImg({ size, color = INK, dot = PICK }: { size: number; color?: string; dot?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", fontSize: size, fontWeight: 800, letterSpacing: "-0.04em", color, lineHeight: 1 }}>
      pickorea
      <div style={{ width: size * 0.22, height: size * 0.22, borderRadius: 999, background: dot, marginLeft: size * 0.06 }} />
    </div>
  );
}

/** 카드·OG 공통: 번호 붙은 항목 줄 */
export function NumberedItems({ items, font, numFont, gap }: { items: string[]; font: number; numFont: number; gap: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap, maxWidth: "72%" }}>
      {items.map((t, i) => (
        <div key={i} style={{ display: "flex", alignItems: "baseline", gap: font * 0.66, fontSize: font, lineHeight: 1.33, fontWeight: 600 }}>
          <span style={{ fontSize: numFont, fontWeight: 800, color: INK_MUTED }}>{String(i + 1).padStart(2, "0")}</span>
          <span>{t}</span>
        </div>
      ))}
    </div>
  );
}

/** 카드에 적는 사이트 주소 (NEXT_PUBLIC_SITE_URL 의 호스트) */
export function siteHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").host.replace(/^www\./, "") || "pickorea";
  } catch {
    return "pickorea";
  }
}
