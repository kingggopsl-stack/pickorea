import { ImageResponse } from "next/og";
import { answerCount, getQuestion, getTop } from "@/lib/data/queries";
import { CATEGORY_COLORS } from "@/lib/categories";
import { basisText, fmt, TOP_MIN_ANSWERS } from "@/lib/format";
import { CategoryPill, INK, INK_MUTED, ogFonts, Shape, WordmarkImg } from "@/lib/og";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Pickorea 질문";

/** 질문 링크 미리보기: 질문 + TOP 3 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const q = await getQuestion(id);
  const fonts = await ogFonts();
  if (!q) return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", background: "#F6F4EF" }} />, { ...size, fonts });
  const [count, top] = await Promise.all([answerCount(id), getTop(id, 3)]);
  const showTop = count >= TOP_MIN_ANSWERS && top.length > 0;

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 28,
          width: "100%",
          height: "100%",
          padding: "56px 72px 48px",
          background: CATEGORY_COLORS[q.category].soft,
          color: INK,
          fontFamily: "Pretendard",
          wordBreak: "keep-all",
          position: "relative",
        }}
      >
        <Shape category={q.category} size={360} style={{ position: "absolute", right: -60, bottom: -40 }} />
        <CategoryPill category={q.category} scale={1} />
        <div style={{ display: "flex", fontSize: 64, lineHeight: 1.19, fontWeight: 800, letterSpacing: "-0.02em", maxWidth: 860 }}>{q.title}</div>
        {showTop ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, width: 760 }}>
            {top.map((r) => (
              <div key={r.item_id} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: 34, lineHeight: 1.35, fontWeight: 600 }}>
                <span style={{ width: 36, fontWeight: 800 }}>{r.rank}</span>
                <span style={{ flex: 1 }}>{r.display_name}</span>
                <span style={{ fontSize: 24, color: INK_MUTED }}>{fmt(r.mentions)}명</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 32, fontWeight: 600, color: INK_MUTED }}>{q.description ?? "당신의 리스트를 적어주세요"}</div>
        )}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 24, marginTop: "auto" }}>
          <WordmarkImg size={40} />
          <span style={{ fontSize: 20, lineHeight: 1.4, fontWeight: 600, color: INK_MUTED }}>
            {showTop ? basisText(count) : `답변 ${fmt(count)}개 · pickorea.kr`}
          </span>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
