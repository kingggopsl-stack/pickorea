import { ImageResponse } from "next/og";
import { answerCount, answerSeq, getAnswer, getQuestion, getTop, matchTotal, myItemRanks } from "@/lib/data/queries";
import { CATEGORIES, CATEGORY_COLORS } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt, ymd } from "@/lib/format";
import { INK, INK_MUTED, ogFonts, PICK, Shape, siteHost } from "@/lib/og";

export const runtime = "nodejs";

const PAPER = "#F6F4EF";
const LINE = "#E5E1D8";
const SUNKEN = "#F1EEE7";
const PICK_SOFT = "#FFE4E1";
const PICK_TEXT = "#C8281C";
const MATCH_MIN_ANSWERS = 2;

/** 취향 티켓 1080×1350 PNG (S4 [이 티켓 저장하기]). ?download=1 이면 첨부 파일 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const answer = await getAnswer((await params).id);
  const q = answer ? await getQuestion(answer.question_id) : null;
  if (!answer || !q) return new Response("Not found", { status: 404 });
  const [fonts, count, ranks, seq, top1] = await Promise.all([
    ogFonts(),
    answerCount(q.id),
    myItemRanks(answer.id),
    answerSeq(q.id, answer.created_at),
    getTop(q.id, 1),
  ]);
  const total = count >= MATCH_MIN_ANSWERS ? await matchTotal(answer.id) : null;
  const max = top1[0]?.mentions ?? 0;
  // 항목 수에 따라 줄여서 1~5개가 모두 카드 안에 들어가게
  const n = ranks.length;
  const compact = n >= 4;
  const k = n <= 2 ? 1 : n === 3 ? 0.84 : 0.74;
  const big = n <= 2 ? 210 : n === 3 ? 170 : 130;

  const img = new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", padding: 60, background: PAPER, color: INK, fontFamily: "Pretendard", wordBreak: "keep-all" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, borderRadius: 64, background: "#fff", overflow: "hidden" }}>
          {/* 위: 카테고리 색 */}
          <div style={{ display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: CATEGORY_COLORS[q.category].soft, padding: compact ? "44px 58px 44px" : "52px 58px 60px" }}>
            <Shape category={q.category} size={380} style={{ position: "absolute", right: -66, bottom: -66 }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, fontWeight: 700 }}>
              <span>
                {CATEGORIES[q.category].name}
                {q.series ? ` · ${q.series.name}` : ""}
              </span>
              {seq > 0 && <span>{copy.match.ticketNo(seq)}</span>}
            </div>
            <div style={{ display: "flex", marginTop: 26, fontSize: 44, lineHeight: 1.36, fontWeight: 700, maxWidth: 780 }}>{q.title}</div>
            {total === null ? (
              <div style={{ display: "flex", marginTop: 56, fontSize: 64, fontWeight: 800 }}>{copy.match.first}</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", marginTop: compact ? 30 : 52, fontSize: 38, fontWeight: 800 }}>{copy.match.title}</div>
                <div style={{ display: "flex", alignItems: "baseline", fontSize: big, lineHeight: 0.95, fontWeight: 800, letterSpacing: "-0.05em" }}>
                  {fmt(total)}
                  <span style={{ fontSize: 76, letterSpacing: "-0.02em" }}>명</span>
                </div>
                <div style={{ display: "flex", marginTop: 16, fontSize: 32, color: INK_MUTED, fontWeight: 600, maxWidth: 700 }}>
                  {total === 0 ? copy.match.none : copy.match.ticketSub(count)}
                </div>
              </div>
            )}
          </div>
          {/* 절취선 */}
          <div style={{ display: "flex", position: "relative", height: 0, borderTop: `5px dashed ${LINE}` }}>
            <div style={{ position: "absolute", left: -34, top: -36, width: 66, height: 66, borderRadius: 999, background: PAPER }} />
            <div style={{ position: "absolute", right: -34, top: -36, width: 66, height: 66, borderRadius: 999, background: PAPER }} />
          </div>
          {/* 아래: 내가 적은 항목 */}
          <div style={{ display: "flex", flexDirection: "column", padding: compact ? "34px 58px 0" : "44px 58px 0", flex: 1, overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <span style={{ fontSize: 38, fontWeight: 800 }}>{copy.match.myItems}</span>
              <span style={{ fontSize: 30, fontWeight: 600, color: INK_MUTED }}>{copy.match.rankHeader}</span>
            </div>
            {ranks.map((r, i) => {
              const first = r.mentions <= 1 || r.rank == null;
              const right = compact ? (
                <span style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
                  <span style={{ fontSize: 40, fontWeight: 800, color: first ? PICK_TEXT : INK }}>{first ? copy.match.firstShort : copy.match.rankN(r.rank!)}</span>
                  <span style={{ fontSize: 26, fontWeight: 600, color: INK_MUTED }}>{first ? "" : copy.match.pickedShort(r.mentions)}</span>
                </span>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  {first ? (
                    <span style={{ fontSize: 38 * k, fontWeight: 800, color: PICK_TEXT, background: PICK_SOFT, borderRadius: 18, padding: "6px 18px" }}>{copy.match.firstShort}</span>
                  ) : (
                    <span style={{ fontSize: 54 * k, fontWeight: 800 }}>{copy.match.rankN(r.rank!)}</span>
                  )}
                  <span style={{ fontSize: 28, fontWeight: 600, color: INK_MUTED }}>{first ? copy.match.itemFirst : copy.match.pickedShort(r.mentions)}</span>
                </div>
              );
              return (
                <div
                  key={r.item_id}
                  style={{ display: "flex", flexDirection: "column", gap: compact ? 10 : 16, padding: `${Math.round(30 * k)}px 0`, borderTop: i ? `3px solid ${SUNKEN}` : "none" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 24 }}>
                    <span style={{ fontSize: Math.round(46 * k), fontWeight: 800, letterSpacing: "-0.02em", maxWidth: 600 }}>{r.raw_text}</span>
                    {right}
                  </div>
                  {!first && max > 0 && (
                    <div style={{ display: "flex", height: compact ? 10 : 14, borderRadius: 14, background: SUNKEN, overflow: "hidden" }}>
                      <div style={{ width: `${Math.max(4, Math.min(100, Math.round((r.mentions / max) * 100)))}%`, height: "100%", borderRadius: 14, background: INK }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {/* 맨 아래 */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "30px 58px 40px", borderTop: `3px solid ${SUNKEN}`, fontSize: 30, fontWeight: 700, color: INK_MUTED }}>
            <span>
              {answer.nickname} · {ymd(new Date(answer.created_at))}
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <span style={{ fontSize: 26, fontWeight: 600 }}>{siteHost()}</span>
              <span style={{ display: "flex", color: INK, fontSize: 38, fontWeight: 800, letterSpacing: "-0.04em" }}>
                pickorea<span style={{ color: PICK }}>.</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts },
  );

  const headers = new Headers(img.headers);
  headers.set("Cache-Control", "public, max-age=60");
  if (new URL(req.url).searchParams.get("download") === "1") {
    headers.set("Content-Disposition", 'attachment; filename="pickorea-ticket.png"');
  }
  return new Response(img.body, { status: 200, headers });
}
