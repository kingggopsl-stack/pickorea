import { ImageResponse } from "next/og";
import { answerCount, getQuestion, getTop } from "@/lib/data/queries";
import { CATEGORY_COLORS } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { basisText, fmt, TOP_MIN_ANSWERS } from "@/lib/format";
import { CategoryPill, INK, INK_MUTED, ogFonts, Shape, siteHost, WordmarkImg } from "@/lib/og";
import { ticketCard } from "@/lib/og-ticket";

export const runtime = "nodejs";

/**
 * S-03 결과 카드 1080×1350: 질문 + TOP 5 + 답변 수 + 기준일 + 로고 + 주소.
 * ?style=C 면 C안 티켓 모양. 답변 10개 미만이면 만들지 않는다 (결과 비공개 규칙).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const q = await getQuestion(id);
  if (!q) return new Response("Not found", { status: 404 });
  const [count, top] = await Promise.all([answerCount(id), getTop(id, 5)]);
  if (count < TOP_MIN_ANSWERS || top.length === 0) return new Response("Not ready", { status: 404 });
  const fonts = await ogFonts();
  const max = top[0].mentions;
  const url = new URL(req.url);

  const img =
    url.searchParams.get("style") === "C"
      ? await ticketCard(
          q,
          {
            label: copy.result.topPick,
            big: "1",
            rows: top.map((r) => ({ num: String(r.rank), text: r.display_name, sub: `${fmt(r.mentions)}명`, bar: Math.round((r.mentions / max) * 100) })),
            foot: "",
            basis: basisText(count),
          },
          fonts,
        )
      : new ImageResponse(
          (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 48,
                width: "100%",
                height: "100%",
                padding: "96px 96px 88px",
                background: CATEGORY_COLORS[q.category].soft,
                color: INK,
                fontFamily: "Pretendard",
                wordBreak: "keep-all",
                position: "relative",
              }}
            >
              <Shape category={q.category} size={360} style={{ position: "absolute", right: -70, top: 300 }} />
              <CategoryPill category={q.category} scale={1.45} />
              <div style={{ display: "flex", fontSize: 80, lineHeight: 1.25, fontWeight: 800, letterSpacing: "-0.02em", maxWidth: 820 }}>{q.title}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 28, padding: "40px 48px", background: "#FFFFFF", borderRadius: 40 }}>
                <span style={{ fontSize: 30, fontWeight: 700, color: INK_MUTED }}>{copy.result.top10.replace("10", "5")}</span>
                {top.map((r) => (
                  <div key={r.item_id} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 28 }}>
                      <span style={{ width: 64, fontSize: r.rank <= 3 ? 64 : 44, fontWeight: 800, letterSpacing: "-0.02em" }}>{r.rank}</span>
                      <span style={{ flex: 1, fontSize: 44, fontWeight: 700 }}>{r.display_name}</span>
                      <span style={{ fontSize: 30, fontWeight: 600, color: INK_MUTED }}>{fmt(r.mentions)}명</span>
                    </div>
                    <div style={{ display: "flex", height: 12, marginLeft: 92, borderRadius: 8, background: "#F1EEE7" }}>
                      <div style={{ display: "flex", width: `${Math.max(4, Math.round((r.mentions / max) * 100))}%`, height: 12, borderRadius: 8, background: INK }} />
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: "auto" }}>
                <span style={{ fontSize: 28, fontWeight: 600, color: INK_MUTED }}>{basisText(count)}</span>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", paddingTop: 32, borderTop: `3px solid ${INK}` }}>
                  <WordmarkImg size={64} />
                  <span style={{ fontSize: 30, fontWeight: 600, color: INK_MUTED }}>{siteHost()}</span>
                </div>
              </div>
            </div>
          ),
          { width: 1080, height: 1350, fonts },
        );

  const headers = new Headers(img.headers);
  headers.set("Cache-Control", "public, max-age=60");
  if (url.searchParams.get("download") === "1") headers.set("Content-Disposition", 'attachment; filename="pickorea-result.png"');
  return new Response(img.body, { status: 200, headers });
}
