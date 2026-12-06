import "server-only";
import { ImageResponse } from "next/og";
import type { Question } from "@/lib/data/types";
import { C, coverDataUrl, PerfImg, siteHost, WordmarkImg, type ogFonts } from "@/lib/og";

type Row = { num: string; text: string; sub?: string; bar?: number; mine?: boolean };
type Fonts = Awaited<ReturnType<typeof ogFonts>>;

/**
 * C안 저장 카드 1080×1350: cobalt 바탕 위 흰 티켓 (커버 → 질문 → 절취선 → 줄들 → 바닥 글).
 * 리스트 카드·결과 카드가 같이 쓴다. 내용은 A안 카드와 같다.
 */
export async function ticketCard(q: Question, body: { label: string; rows: Row[]; foot: string; basis?: string; big?: string }, fonts: Fonts) {
  const cover = await coverDataUrl(q);
  const W = 1080 - 120;
  const many = body.rows.length > 3;
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "60px 60px 48px", background: C.bg, fontFamily: "Pretendard", wordBreak: "keep-all" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "#FFFFFF", borderRadius: 56, color: C.ink, overflow: "hidden" }}>
          <div style={{ display: "flex", position: "relative", margin: "20px 20px 0", height: 330, borderRadius: 40, overflow: "hidden", background: "#0B2BB8" }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            {cover ? <img src={cover} width={W - 40} height={330} style={{ objectFit: "cover" }} /> : null}
            <div style={{ position: "absolute", left: 24, top: 24, display: "flex", height: 52, padding: "0 22px", alignItems: "center", borderRadius: 999, background: "rgba(17,17,17,.82)", color: "#FFFFFF", fontSize: 24, fontWeight: 800 }}>
              {body.label}
            </div>
            {body.big ? (
              <div style={{ position: "absolute", left: 36, bottom: -40, display: "flex", fontSize: 300, fontWeight: 800, letterSpacing: "-0.08em", color: "#FFFFFF", lineHeight: 1 }}>{body.big}</div>
            ) : null}
          </div>
          <div style={{ display: "flex", padding: "36px 52px 8px", fontSize: 64, lineHeight: 1.22, fontWeight: 800, letterSpacing: "-0.05em" }}>{q.title}</div>
          <PerfImg notch={48} width={W} />
          <div style={{ display: "flex", flexDirection: "column", gap: many ? 18 : 28, padding: "8px 52px" }}>
            {body.rows.map((r, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
                  <span style={{ fontSize: many ? 36 : 44, fontWeight: 800, color: C.bg, letterSpacing: "-0.04em", width: 64 }}>{r.num}</span>
                  <span style={{ flex: 1, fontSize: many ? 40 : 50, fontWeight: 700, letterSpacing: "-0.03em" }}>{r.text}</span>
                  {r.sub ? <span style={{ fontSize: 28, fontWeight: 700, color: C.muted }}>{r.sub}</span> : null}
                </div>
                {r.bar != null ? (
                  <div style={{ display: "flex", height: 14, marginLeft: 88, borderRadius: 10, background: C.track }}>
                    <div style={{ display: "flex", width: `${Math.max(4, r.bar)}%`, height: 14, borderRadius: 10, background: i === 0 ? C.bg : C.ink }} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto", padding: "24px 52px 40px" }}>
            {body.basis ? <span style={{ fontSize: 24, fontWeight: 600, color: C.muted }}>{body.basis}</span> : null}
            {body.foot ? <span style={{ fontSize: 28, fontWeight: 700, color: C.muted }}>{body.foot}</span> : null}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", paddingTop: 36 }}>
          <WordmarkImg size={60} color="#FFFFFF" dot={C.lime} />
          <span style={{ fontSize: 28, fontWeight: 700, color: "rgba(255,255,255,.85)" }}>{siteHost()}</span>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts },
  );
}
