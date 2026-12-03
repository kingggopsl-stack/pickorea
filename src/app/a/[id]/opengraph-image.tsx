import { ImageResponse } from "next/og";
import { getAnswer, getQuestion } from "@/lib/data/queries";
import { CATEGORY_COLORS } from "@/lib/categories";
import { CategoryPill, INK, INK_MUTED, NumberedItems, ogFonts, Shape, WordmarkImg } from "@/lib/og";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Pickorea 리스트";

/** 답 링크 미리보기: 질문 + 내 항목 3개 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const answer = await getAnswer((await params).id);
  const q = answer ? await getQuestion(answer.question_id) : null;
  const fonts = await ogFonts();
  if (!answer || !q) return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", background: "#F6F4EF" }} />, { ...size, fonts });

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
        <NumberedItems items={answer.items.slice(0, 3).map((i) => i.raw_text)} font={34} numFont={22} gap={8} />
        <div style={{ display: "flex", alignItems: "flex-end", gap: 24, marginTop: "auto" }}>
          <WordmarkImg size={40} />
          <span style={{ fontSize: 22, lineHeight: 1.3, fontWeight: 600, color: INK_MUTED }}>@{answer.nickname}의 리스트 · pickorea.kr</span>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
