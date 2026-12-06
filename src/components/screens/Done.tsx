import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { Match } from "@/lib/data/types";
import type { DoneData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { ListShareActions } from "@/components/share/ListShareActions";
import { Nickname } from "./Nickname";

/** S4 취향 비교: 나와 겹친 사람(56px) + 내 항목별 전체 언급 순위 → 겹친 답 3장 → 이름 → 공유 → 결과 전체 보기 */
export function Done({ data }: { data: DoneData }) {
  const { question: q, myAnswer, ranks, matches } = data;
  const visible = !myAnswer.is_pending && !myAnswer.is_hidden;
  const mine = new Set(myAnswer.items.map((i) => i.item_id).filter((x): x is number => x != null));
  return (
    <div className={`${catClass(q.category)} mx-auto flex min-h-dvh max-w-[480px] flex-col gap-3 px-4 pb-10`}>
      <TrackView event="match_view" params={{ question_id: q.id, matched: matches?.total ?? 0 }} />
      <header className="grid h-14 grid-cols-[44px_1fr_44px] items-center">
        <Link className="pk-icon-btn" href={`/q/${q.id}`} aria-label="닫기">
          <Icon name="close" />
        </Link>
        <span className="text-center text-caption !font-semibold text-ink-muted">{copy.match.registeredTitle}</span>
      </header>

      <section className="flex flex-col gap-1.5 rounded-lg border-2 border-pick bg-card p-6" aria-label={copy.match.title}>
        {!visible ? (
          <p className="text-body text-ink-muted">{copy.detail.pending}</p>
        ) : matches === null ? (
          <p className="text-title">{copy.match.first}</p>
        ) : (
          <>
            <p className="text-label">{copy.match.title}</p>
            <p className="pk-num text-[56px] font-extrabold leading-[60px] tracking-[-0.03em]">{copy.match.count(matches.total)}</p>
            <p className="text-caption text-ink-muted">{matches.total === 0 ? copy.match.none : copy.match.matchSub(data.count)}</p>
          </>
        )}
        <ul className="mt-2.5">
          {ranks.map((r) => {
            const isFirst = r.mentions <= 1 || r.rank == null;
            return (
              <li key={r.item_id} className="flex items-center gap-2.5 border-t border-card-sunken py-3">
                <span className="h-2 w-2 flex-none rounded-pill bg-cat" aria-hidden="true" />
                <span className="flex-1 text-body-lg !font-semibold">{r.raw_text}</span>
                {isFirst ? (
                  <span className="pk-chip pk-chip-mine">{copy.match.itemFirst}</span>
                ) : (
                  <span className="pk-num text-right text-caption text-ink-muted">
                    {copy.match.itemRankShort(r.rank!)}
                    <br />
                    {copy.match.itemPicked(r.mentions)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {matches && matches.top.length > 0 && (
        <section className="flex flex-col gap-3" aria-label={copy.match.topMatches}>
          <h2 className="mt-3 text-title">{copy.match.topMatches}</h2>
          {matches.top.map((m, i) => (
            <MatchCard key={m.answer.id} m={m} mine={mine} strong={m.overlap >= (matches.top[0]?.overlap ?? 1) && i < 2} />
          ))}
        </section>
      )}

      <section className="rounded-lg bg-card-sunken p-5">
        <Nickname initial={data.nickname} />
      </section>

      <div className="mt-1">
        <ListShareActions answerId={myAnswer.id} questionTitle={q.title} />
      </div>

      <Link className="pk-btn pk-btn-ghost pk-btn-block !text-ink" href={`/q/${q.id}/result`}>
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

/** 겹친 답: 닉네임 + "n개 겹침", 겹친 항목은 굵게, 나머지는 흐리게 */
function MatchCard({ m, mine, strong }: { m: Match; mine: Set<number>; strong: boolean }) {
  const a = m.answer;
  return (
    <Link href={`/a/${a.id}`} className="flex flex-col gap-2.5 rounded-lg border border-line bg-card p-5">
      <span className="flex items-center gap-2 text-caption !font-semibold">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-card-sunken text-[12px] font-bold">{Array.from(a.nickname)[0]}</span>
        {a.nickname}
        <span className={`pk-chip ml-auto ${strong ? "pk-chip-sponsor" : "pk-chip-quiet"}`}>{copy.match.overlap(m.overlap)}</span>
      </span>
      <ul className="text-body-lg">
        {a.items.map((it) => {
          const hit = it.item_id != null && mine.has(it.item_id);
          return (
            <li key={it.position} className={hit ? "font-bold" : "text-ink-muted"}>
              {it.raw_text}
            </li>
          );
        })}
      </ul>
      {a.note && <p className="text-body text-ink-muted">{a.note}</p>}
    </Link>
  );
}
