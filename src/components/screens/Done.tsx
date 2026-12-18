import Link from "@/components/ui/Link";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { ymd } from "@/lib/format";
import type { ItemRank, Match } from "@/lib/data/types";
import type { DoneData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { TicketActions } from "@/components/share/TicketActions";

/** S4 취향 비교 (v2.3): 취향 티켓 → 저장·공유·이름 바꾸기 → 나와 가장 많이 겹친 답 3장 → 결과 전체 보기 */
export function Done({ data, canLogin }: { data: DoneData; canLogin: boolean }) {
  const { question: q, myAnswer, ranks, matches } = data;
  const visible = !myAnswer.is_pending && !myAnswer.is_hidden;
  const mine = new Set(myAnswer.items.map((i) => i.item_id).filter((x): x is number => x != null));
  const topOverlap = matches?.top[0]?.overlap ?? 0;
  return (
    <div className={`${catClass(q.category)} mx-auto flex min-h-dvh max-w-[480px] flex-col px-4 pb-10`}>
      <TrackView event="match_view" params={{ question_id: q.id, matched: matches?.total ?? 0 }} />
      <header className="grid h-14 grid-cols-[44px_1fr_44px] items-center">
        <Link className="pk-icon-btn" href={`/q/${q.id}`} aria-label="닫기">
          <Icon name="close" />
        </Link>
        <span className="text-center text-caption !font-semibold text-ink-muted">{copy.match.registeredTitle}</span>
      </header>

      <article aria-label={copy.match.ticket} className="overflow-hidden rounded-[24px] bg-card shadow-[0_10px_30px_rgba(26,26,26,.08)]">
        <div className="relative overflow-hidden bg-cat-soft px-[22px] pt-5 pb-[26px]">
          <div className="relative z-[1] flex justify-between gap-3 text-[12px] font-bold">
            <span>
              {CATEGORIES[q.category].name}
              {q.series ? ` · ${q.series.name}` : ""}
            </span>
            {data.seq > 0 && <span className="pk-num">{copy.match.ticketNo(data.seq)}</span>}
          </div>
          <p className="relative z-[1] mt-2.5 max-w-[80%] text-[16px] leading-[22px] font-bold">{q.title}</p>
          {!visible ? (
            <p className="relative z-[1] mt-6 text-body text-ink-muted">{copy.detail.pending}</p>
          ) : matches === null ? (
            <p className="relative z-[1] mt-6 text-title-lg !font-extrabold">{copy.match.first}</p>
          ) : (
            <>
              <p className="relative z-[1] mt-[22px] text-[15px] font-extrabold">{copy.match.title}</p>
              <p className="pk-num relative z-[1] mt-0.5 text-[84px] leading-[80px] font-extrabold tracking-[-0.05em]">
                {matches.total.toLocaleString("ko-KR")}
                <span className="text-[30px] tracking-[-0.02em]">명</span>
              </p>
              <p className="relative z-[1] mt-1.5 max-w-[72%] text-caption text-ink-muted">{matches.total === 0 ? copy.match.none : copy.match.ticketSub(data.count)}</p>
            </>
          )}
          <CategoryShape category={q.category} className="absolute -right-[26px] -bottom-[26px] h-[150px] w-[150px] fill-cat" />
        </div>
        <div className="pk-ticket-cut" aria-hidden="true" />
        <div className="px-[22px] pt-4 pb-1.5">
          <div className="mb-1 flex items-baseline justify-between">
            <b className="text-[15px]">{copy.match.myItems}</b>
            <span className="text-[12px] text-ink-muted">{copy.match.rankHeader}</span>
          </div>
          <ul>
            {ranks.map((r, i) => (
              <RankItem key={r.item_id} r={r} max={data.topMentions} first={i === 0} />
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between border-t border-card-sunken px-[22px] pt-3 pb-4 text-[12px] font-bold text-ink-muted">
          <span>
            {data.nickname} · {ymd(new Date(myAnswer.created_at))}
          </span>
          <span>
            pickorea<span className="text-pick">.</span>
          </span>
        </div>
      </article>

      <TicketActions answerId={myAnswer.id} questionTitle={q.title} nickname={data.nickname} canLogin={canLogin} />

      {matches && matches.top.length > 0 && (
        <section className="flex flex-col gap-2.5" aria-label={copy.match.topMatches}>
          <h2 className="mt-8 mb-0.5 text-[20px] font-extrabold tracking-[-0.02em]">{copy.match.topMatches}</h2>
          {matches.top.map((m) => (
            <MatchCard key={m.answer.id} m={m} mine={mine} strong={m.overlap >= topOverlap} />
          ))}
        </section>
      )}

      <Link className="pk-btn pk-btn-ghost pk-btn-block mt-4 !text-ink" href={`/q/${q.id}/result`}>
        {copy.match.seeAllArrow}
      </Link>
      {q.series?.weekday != null ? (
        <p className="text-center text-caption text-ink-muted">{copy.match.nextSeriesDay(q.series.weekday)}</p>
      ) : data.next ? (
        <Link className="text-center text-caption text-ink-muted underline" href={`/q/${data.next.id}`}>
          {copy.match.nextQuestion} · {data.next.title}
        </Link>
      ) : null}
    </div>
  );
}

/** R-02 티켓 안 항목 줄: 항목명 / "n위" + "n명이 선택" / 1위 대비 막대. 처음 적은 항목은 레드 "처음" */
function RankItem({ r, max, first }: { r: ItemRank; max: number; first: boolean }) {
  const isFirst = r.mentions <= 1 || r.rank == null;
  return (
    <li className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 py-3.5 ${first ? "" : "border-t border-card-sunken"}`}>
      <h3 className="text-[19px] leading-[25px] font-extrabold tracking-[-0.02em]">{r.raw_text}</h3>
      <div className="text-right whitespace-nowrap">
        {isFirst ? (
          <b className="inline-block rounded-sm bg-pick-soft px-2 py-1 text-[16px] font-extrabold text-pick-text">{copy.match.firstShort}</b>
        ) : (
          <b className="pk-num text-[22px] font-extrabold">{copy.match.rankN(r.rank!)}</b>
        )}
        <span className="pk-num block text-[12px] font-semibold text-ink-muted">{isFirst ? copy.match.itemFirst : copy.match.pickedShort(r.mentions)}</span>
      </div>
      {!isFirst && max > 0 && (
        <i className="col-span-2 block h-1.5 overflow-hidden rounded-[6px] bg-card-sunken" aria-hidden="true">
          <i className="block h-full rounded-[6px] bg-ink" style={{ width: `${Math.max(4, Math.min(100, Math.round((r.mentions / max) * 100)))}%` }} />
        </i>
      )}
    </li>
  );
}

/** C-01 (v2.3) 겹친 답: 왼쪽 겹친 개수 / 오른쪽 닉네임 → 겹친 항목(검정 칩) → 다른 항목(테두리 칩) */
function MatchCard({ m, mine, strong }: { m: Match; mine: Set<number>; strong: boolean }) {
  const a = m.answer;
  const hit = a.items.filter((it) => it.item_id != null && mine.has(it.item_id));
  const other = a.items.filter((it) => !(it.item_id != null && mine.has(it.item_id)));
  return (
    <Link href={`/a/${a.id}`} className="grid grid-cols-[64px_1fr] gap-3.5 rounded-lg border border-line bg-card p-4">
      <span className="border-r border-card-sunken pr-3 text-center">
        <b className={`pk-num block text-[40px] leading-10 font-extrabold ${strong ? "" : "text-ink-muted"}`}>{m.overlap}</b>
        <span className="text-[11px] font-bold text-ink-muted">{copy.match.overlapUnit}</span>
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-card-sunken text-[12px] font-extrabold" aria-hidden="true">
            {Array.from(a.nickname)[0]}
          </span>
          <b className="text-[15px]">{a.nickname}</b>
        </span>
        {hit.length > 0 && (
          <>
            <span className="mt-2.5 mb-1.5 block text-[11px] font-bold text-ink-muted">{copy.match.overlapLabel}</span>
            <span className="flex flex-wrap gap-1.5">
              {hit.map((it) => (
                <span key={it.position} className="inline-flex h-8 items-center rounded-pill bg-ink px-3 text-[14px] font-bold text-on-ink">
                  {it.raw_text}
                </span>
              ))}
            </span>
          </>
        )}
        {other.length > 0 && (
          <>
            <span className="mt-2.5 mb-1.5 block text-[11px] font-bold text-ink-muted">{copy.match.otherLabel}</span>
            <span className="flex flex-wrap gap-1.5">
              {other.map((it) => (
                <span key={it.position} className="inline-flex h-8 items-center rounded-pill border border-line px-3 text-[14px] font-semibold text-ink-muted">
                  {it.raw_text}
                </span>
              ))}
            </span>
          </>
        )}
      </span>
    </Link>
  );
}
