/**
 * 픽키(브랜드 캐릭터)와 카테고리 다섯 친구. 시안 pickorea-v2.4-handoff/assets 의 SVG 를 옮긴 것.
 * 색은 pickorea.css 의 --friend-* · --cheek 변수, 선·몸통은 ink·card 토큰.
 */
import type { CategoryId } from "@/lib/categories";

const INK = { stroke: "var(--ink)", strokeLinecap: "round" as const };

type PickyFace = "smile" | "joy" | "wow";

/** 픽키: viewBox 200×220, size = 가로 px (세로는 1.1배) */
export function Picky({ size = 32, face = "smile", wave = false, label = "픽키", className }: { size?: number; face?: PickyFace; wave?: boolean; label?: string | null; className?: string }) {
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  return (
    <svg viewBox="0 0 200 220" width={size} height={Math.round(size * 1.1)} className={className} {...a11y}>
      <path d="M100,32 Q98,20 104,12" fill="none" strokeWidth={5} {...INK} />
      <circle cx="105" cy="10" r="9" style={{ fill: "var(--pick)" }} />
      <path d="M20,104 Q8,106 4,120" fill="none" strokeWidth={6} {...INK} />
      <path d={wave ? "M180,104 Q192,92 196,74" : "M180,104 Q192,104 198,116"} fill="none" strokeWidth={6} {...INK} />
      <path d="M78,198 L76,214 M122,198 L124,214 M66,215 H80 M120,215 H134" strokeWidth={6} {...INK} />
      <path
        d="M48,30 H152 A28,28 0 0 1 180,58 V136 A14,14 0 0 0 180,164 V172 A28,28 0 0 1 152,200 H48 A28,28 0 0 1 20,172 V164 A14,14 0 0 0 20,136 V58 A28,28 0 0 1 48,30 Z"
        style={{ fill: "var(--card)" }}
        stroke="var(--ink)"
        strokeWidth={6}
        strokeLinejoin="round"
      />
      <line x1="40" y1="150" x2="160" y2="150" strokeWidth={3} strokeDasharray="6 7" {...INK} />
      <g transform="translate(100 96) scale(1.6) translate(-100 -96)">
        {face === "smile" && (
          <>
            <circle cx="85" cy="92" r="4" style={{ fill: "var(--ink)" }} />
            <circle cx="115" cy="92" r="4" style={{ fill: "var(--ink)" }} />
            <path d="M94,101 Q100,107 106,101" fill="none" strokeWidth={3.5} {...INK} />
          </>
        )}
        {face === "joy" && (
          <>
            <path d="M80,93 Q85,87 90,93 M110,93 Q115,87 120,93" fill="none" strokeWidth={3.5} {...INK} />
            <path d="M93,101 Q100,111 107,101 Z" style={{ fill: "var(--ink)" }} />
          </>
        )}
        {face === "wow" && (
          <>
            <circle cx="85" cy="92" r="5.5" style={{ fill: "var(--card)" }} stroke="var(--ink)" strokeWidth={2.5} />
            <circle cx="115" cy="92" r="5.5" style={{ fill: "var(--card)" }} stroke="var(--ink)" strokeWidth={2.5} />
            <circle cx="85" cy="92" r="2.2" style={{ fill: "var(--ink)" }} />
            <circle cx="115" cy="92" r="2.2" style={{ fill: "var(--ink)" }} />
            <ellipse cx="100" cy="106" rx="4" ry="5" style={{ fill: "var(--ink)" }} />
          </>
        )}
        <ellipse cx="76" cy="101" rx="5" ry="3.5" opacity={0.8} style={{ fill: "var(--cheek)" }} />
        <ellipse cx="124" cy="101" rx="5" ry="3.5" opacity={0.8} style={{ fill: "var(--cheek)" }} />
      </g>
      <text x="100" y="184" textAnchor="middle" fontSize="15" fontWeight="800" letterSpacing="2" style={{ fill: "var(--ink)" }}>
        PICK
      </text>
    </svg>
  );
}

type FriendFace = "smile" | "wink" | "joy" | "wow";

const FRIENDS: Record<CategoryId, { body: React.ReactNode; legs: string; arms: string; faceY: number; cheek: string }> = {
  memory: {
    body: <path d="M22,100 V60 A38,38 0 0 1 98,60 V100 Q98,110 88,110 H32 Q22,110 22,100 Z" style={{ fill: "var(--friend-memory)" }} />,
    legs: "M48,108 L46,126 M72,108 L74,126 M40,127 H50 M70,127 H80",
    arms: "M22,74 Q12,76 6,86 M98,74 Q108,70 112,66",
    faceY: 66,
    cheek: "var(--cheek)",
  },
  food: {
    body: (
      <g style={{ fill: "var(--friend-food)" }}>
        <circle cx="36" cy="58" r="26" />
        <circle cx="84" cy="58" r="26" />
        <circle cx="60" cy="34" r="26" />
        <circle cx="60" cy="80" r="26" />
        <circle cx="60" cy="58" r="28" />
      </g>
    ),
    legs: "M48,100 L46,118 M72,100 L74,118 M40,119 H50 M70,119 H80",
    arms: "M24,66 Q14,68 8,78 M96,66 Q106,62 110,58",
    faceY: 56,
    cheek: "var(--cheek-strong)",
  },
  daily: {
    body: <circle cx="60" cy="58" r="46" style={{ fill: "var(--friend-daily)" }} />,
    legs: "M48,102 L46,120 M72,102 L74,120 M40,121 H50 M70,121 H80",
    arms: "M16,66 Q6,68 0,78 M104,66 Q114,62 118,58",
    faceY: 56,
    cheek: "var(--cheek)",
  },
  shop: {
    body: <polygon points="38,24 82,24 100,100 20,100" style={{ fill: "var(--friend-shop)", stroke: "var(--friend-shop)" }} strokeWidth={18} strokeLinejoin="round" />,
    legs: "M46,104 L44,122 M74,104 L76,122 M38,123 H48 M72,123 H82",
    arms: "M18,70 Q8,72 2,82 M102,70 Q112,66 116,62",
    faceY: 60,
    cheek: "var(--cheek)",
  },
  hobby: {
    body: <polygon points="60,14 104,58 60,102 16,58" style={{ fill: "var(--friend-hobby)", stroke: "var(--friend-hobby)" }} strokeWidth={18} strokeLinejoin="round" />,
    legs: "M50,102 L48,120 M70,102 L72,120 M42,121 H52 M68,121 H78",
    arms: "M18,60 Q8,62 2,72 M102,60 Q112,56 116,52",
    faceY: 56,
    cheek: "var(--cheek)",
  },
};

/** 카테고리 친구 (모리·냠냠·동글·구니·하비): viewBox 140×146, size = 가로 px */
export function Friend({ category, size = 80, face = "smile", label = null, className }: { category: CategoryId; size?: number; face?: FriendFace; label?: string | null; className?: string }) {
  const f = FRIENDS[category];
  const y = f.faceY;
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  return (
    <svg viewBox="-10 -6 140 146" width={size} height={Math.round((size * 146) / 140)} className={className} {...a11y}>
      <path d={f.legs} strokeWidth={4} {...INK} />
      <path d={f.arms} fill="none" strokeWidth={4} {...INK} />
      {f.body}
      <g transform={`translate(60 ${y}) scale(1.3) translate(-60 -${y})`}>
        {(face === "smile" || face === "wink") && (
          <>
            <circle cx="48" cy={y} r="4" style={{ fill: "var(--ink)" }} />
            {face === "smile" ? <circle cx="72" cy={y} r="4" style={{ fill: "var(--ink)" }} /> : <path d={`M67,${y} H77`} strokeWidth={3.5} {...INK} />}
            <path d={`M54,${y + 9} Q60,${y + 15} 66,${y + 9}`} fill="none" strokeWidth={3.5} {...INK} />
          </>
        )}
        {face === "joy" && (
          <>
            <path d={`M43,${y + 1} Q48,${y - 5} 53,${y + 1} M67,${y + 1} Q72,${y - 5} 77,${y + 1}`} fill="none" strokeWidth={3.5} {...INK} />
            <path d={`M53,${y + 9} Q60,${y + 19} 67,${y + 9} Z`} style={{ fill: "var(--ink)" }} />
          </>
        )}
        {face === "wow" && (
          <>
            <circle cx="48" cy={y} r="5.5" style={{ fill: "var(--card)" }} stroke="var(--ink)" strokeWidth={2.5} />
            <circle cx="72" cy={y} r="5.5" style={{ fill: "var(--card)" }} stroke="var(--ink)" strokeWidth={2.5} />
            <circle cx="48" cy={y} r="2.2" style={{ fill: "var(--ink)" }} />
            <circle cx="72" cy={y} r="2.2" style={{ fill: "var(--ink)" }} />
            <ellipse cx="60" cy={y + 14} rx="4" ry="5" style={{ fill: "var(--ink)" }} />
          </>
        )}
        <ellipse cx="39" cy={y + 9} rx="5" ry="3.5" opacity={0.8} style={{ fill: f.cheek }} />
        <ellipse cx="81" cy={y + 9} rx="5" ry="3.5" opacity={0.8} style={{ fill: f.cheek }} />
      </g>
    </svg>
  );
}
