import { ImageResponse } from "next/og";
import { CATEGORY_IDS } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { INK, INK_MUTED, ogFonts, PICK, Shape } from "@/lib/og";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = copy.about.metaTitle;

/** /about 링크 미리보기: 워드마크 + 슬로건 + 카테고리 도형 다섯 개 */
export default async function Image() {
  const fonts = await ogFonts();
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          background: "linear-gradient(180deg, #FFE7DC 0%, #FFF4EE 60%, #FFFFFF 100%)",
          color: INK,
          fontFamily: "Pretendard",
          wordBreak: "keep-all",
        }}
      >
        <div style={{ display: "flex", fontSize: 150, lineHeight: 1, fontWeight: 800, letterSpacing: "-0.05em", color: PICK }}>pickorea</div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 56, fontWeight: 800, letterSpacing: "-0.02em" }}>{copy.about.hero.title}</div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 28, fontWeight: 600, color: INK_MUTED }}>{copy.about.hero.sub}</div>
        <div style={{ display: "flex", gap: 28, marginTop: 48 }}>
          {CATEGORY_IDS.map((c) => (
            <Shape key={c} category={c} size={64} />
          ))}
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
