import Link from "next/link";
import { copy } from "@/lib/copy";
import { mmdd } from "@/lib/format";
import type { DoneData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { Barcode, Perf, TicketCover } from "./Ticket";
import { PrintReveal } from "./PrintReveal";
import { TearStub } from "./TearStub";
import { NicknameC } from "./NicknameC";

/** S4 취향 비교 (C안): 티켓이 출력됨 → 나와 겹친 사람(96px, cobalt) → 내 항목별 전체 언급 순위 → 절취선 → 그루터기(가장 많이 겹친 답) */
export function DoneC({ data }: { data: DoneData }) {
  const { question: q, myAnswer, ranks, matches } = data;
  const visible = !myAnswer.is_pending && !myAnswer.is_hidden;
  const best = matches?.top[0] ?? null;
  return (
    <div className="c-root pb-10">
      <TrackView event="match_view" params={{ question_id: q.id, matched: matches?.total ?? 0 }} />
      <div className="mx-auto max-w-[480px]">
        <header className="flex h-14 items-center justify-between px-4">
          <span className="c-label c-on-blue-muted">{data.edited ? "수정됐어요" : copy.compose.issued}</span>
          <Link className="c-icon-btn" href={`/q/${q.id}`} aria-label="닫기">
            <Icon name="close" />
          </Link>
        </header>

        <PrintReveal>
          <article className="c-ticket">
            <TicketCover question={q} />
            <div className="px-[22px] pt-4">
              <p className="c-muted text-[13px] font-bold">{q.title}</p>
              {!visible ? (
                <p className="pt-2 text-[16px] font-bold">{copy.detail.pending}</p>
              ) : matches === null ? (
                <p className="c-q pt-2">{copy.match.first}</p>
              ) : (
                <>
                  <p className="c-label c-muted pt-3">{copy.match.title}</p>
                  <p className="c-num pt-1 text-[96px] text-[#1F4BFF]">
                    {matches.total}
                    <span className="text-[28px] tracking-[-0.04em]">명</span>
                  </p>
                  {matches.total === 0 && <p className="c-muted text-[13px] font-bold">{copy.match.none}</p>}
                </>
              )}
            </div>
            <ul className="flex flex-col px-[22px] pt-3 pb-2">
              {ranks.map((r, i) => {
                const isFirst = r.mentions <= 1 || r.rank == null;
                return (
                  <li key={r.item_id} className={`flex flex-col py-2.5 ${i > 0 ? "border-t border-[#EEF1FF]" : ""}`}>
                    <span className="flex items-center gap-2">
                      <span className="c-num text-[18px] text-[#1F4BFF]">{String(i + 1).padStart(2, "0")}</span>
                      <span className="c-item">{r.raw_text}</span>
                      {isFirst && <span className="c-tag c-tag-lime !h-5">{copy.match.firstChip}</span>}
                    </span>
                    <span className="c-muted pl-8 text-[13px] font-bold">{isFirst ? copy.match.itemFirst : copy.match.itemRank(r.rank!, r.mentions)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="px-[22px] pb-4">
              <NicknameC initial={data.nickname} />
            </div>
          </article>
        </PrintReveal>

        <TearStub answerId={myAnswer.id} questionId={q.id} questionTitle={q.title}>
          <div className="mx-4 -mt-2">
            <div className="c-ticket">
              <Perf />
              {best ? (
                <div className="flex flex-col gap-1 px-[22px] pb-1">
                  <p className="c-label c-muted">{copy.match.topMatches}</p>
                  <p className="flex items-center gap-2 text-[15px] font-extrabold">
                    {best.answer.nickname}
                    <span className="c-tag c-tag-lime">{copy.match.overlap(best.overlap)}</span>
                    <span className="c-muted ml-auto text-[12px]">{mmdd(best.answer.created_at)}</span>
                  </p>
                  <p className="text-[15px] font-bold">{best.answer.items.map((i) => i.raw_text).join(" · ")}</p>
                </div>
              ) : (
                <p className="px-[22px] text-[15px] font-bold">
                  {data.nickname} · {mmdd(myAnswer.created_at)}
                </p>
              )}
              <Barcode bars={ranks.map((r) => Math.max(1, r.mentions))} />
            </div>
          </div>
        </TearStub>

        {matches && matches.top.length > 1 && (
          <ul className="flex flex-col gap-2 px-4 pt-6">
            {matches.top.slice(1).map((m) => (
              <li key={m.answer.id}>
                <Link href={`/a/${m.answer.id}`} className="c-mini flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block text-[14px] font-extrabold">{m.answer.nickname}</span>
                    <span className="c-muted block truncate text-[13px] font-bold">{m.answer.items.map((i) => i.raw_text).join(" · ")}</span>
                  </span>
                  <span className="c-tag c-tag-lime flex-none">{copy.match.overlap(m.overlap)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col items-center gap-2 px-4 pt-6">
          {q.series && <p className="c-on-blue-muted text-[13px] font-bold">{copy.match.nextSeries(q.series.name)}</p>}
          {data.next && (
            <Link className="c-btn c-btn-glass w-full" href={`/q/${data.next.id}`}>
              {copy.match.nextQuestion} · {data.next.title}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
