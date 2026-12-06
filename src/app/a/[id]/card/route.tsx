import { ImageResponse } from "next/og";
import { getAnswer, getQuestion } from "@/lib/data/queries";
import { CATEGORY_COLORS } from "@/lib/categories";
import { CategoryPill, INK, INK_MUTED, NumberedItems, ogFonts, Shape, siteHost, WordmarkImg } from "@/lib/og";
import { ticketCard } from "@/lib/og-ticket";

export const runtime = "nodejs";

/** 리스트 카드 1080×1350 PNG (저장용). ?style=C 면 C안 티켓 모양(내용은 같음). ?download=1 이면 첨부 파일 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const answer = await getAnswer((await params).id);
  const q = answer ? await getQuestion(answer.question_id) : null;
  if (!answer || !q) return new Response("Not found", { status: 404 });
  const fonts = await ogFonts();
  const items = answer.items.map((i) => i.raw_text);

  const img = new URL(req.url).searchParams.get("style") === "C"
    ? await ticketCard(q, {
        label: `@${answer.nickname}`,
        rows: items.map((t, i) => ({ num: String(i + 1).padStart(2, "0"), text: t })),
        foot: `${q.series?.name ?? ""}`,
      }, fonts)
    : new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 64,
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
        <Shape category={q.category} size={400} style={{ position: "absolute", right: -80, bottom: 280 }} />
        <CategoryPill category={q.category} scale={1.45} />
        <div style={{ display: "flex", fontSize: 96, lineHeight: 1.29, fontWeight: 800, letterSpacing: "-0.02em", maxWidth: 860 }}>{q.title}</div>
        <NumberedItems
          items={items}
          font={answer.items.length > 3 ? 48 : 60}
          numFont={answer.items.length > 3 ? 32 : 40}
          gap={answer.items.length > 3 ? 24 : 36}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginTop: "auto",
            paddingTop: 40,
            borderTop: `3px solid ${INK}`,
          }}
        >
          <span style={{ fontSize: 44, fontWeight: 700 }}>@{answer.nickname}</span>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
            <WordmarkImg size={68} />
            <span style={{ fontSize: 30, fontWeight: 600, color: INK_MUTED }}>{siteHost()}</span>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts },
  );

  const headers = new Headers(img.headers);
  headers.set("Cache-Control", "public, max-age=60");
  if (new URL(req.url).searchParams.get("download") === "1") {
    headers.set("Content-Disposition", 'attachment; filename="pickorea-card.png"');
  }
  return new Response(img.body, { status: 200, headers });
}
