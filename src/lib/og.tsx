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

// ── C안 카드 스타일 (cobalt 바탕 + 흰 티켓) ──────────────
export const C = { bg: "#1F4BFF", ink: "#111111", muted: "#5C5C5C", lime: "#D7FF3A", perf: "#C9D3FF", track: "#EEF1FF", mine: "#FF3B30" };

const coverCache = new Map<string, string>();
/** 커버 이미지를 data URL 로 (satori 는 상대 경로를 못 읽는다) */
export async function coverDataUrl(q: { cover_url: string | null; category: CategoryId }): Promise<string | null> {
  const { coverOf } = await import("@/lib/covers");
  const src = coverOf(q);
  if (/^https?:/.test(src)) return src;
  const hit = coverCache.get(src);
  if (hit) return hit;
  try {
    const buf = await readFile(path.join(process.cwd(), "public", src));
    const url = `data:image/jpeg;base64,${buf.toString("base64")}`;
    coverCache.set(src, url);
    return url;
  } catch {
    return null;
  }
}

/** 티켓 절취선 (양옆 노치는 바탕색 원) */
export function PerfImg({ notch, width }: { notch: number; width: number }) {
  return (
    <div style={{ display: "flex", position: "relative", height: notch, width, alignItems: "center" }}>
      <div style={{ position: "absolute", left: -notch / 2, top: 0, width: notch, height: notch, borderRadius: 999, background: C.bg }} />
      <div style={{ display: "flex", flex: 1, margin: `0 ${notch}px`, borderTop: `4px dashed ${C.perf}` }} />
      <div style={{ position: "absolute", right: -notch / 2, top: 0, width: notch, height: notch, borderRadius: 999, background: C.bg }} />
    </div>
  );
}
