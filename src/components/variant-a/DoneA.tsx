import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import type { DoneData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { Chip } from "@/components/ui/Chip";
import { TrackView } from "@/components/ui/TrackView";
import { AnswerCard } from "@/components/answer/AnswerCard";
import { ListShareActions } from "@/components/share/ListShareActions";
import { NicknameA } from "./NicknameA";

/** S4 취향 비교 (A안): 나와 겹친 사람(56px) + 내 항목별 전체 언급 순위 → 겹친 답 3장 → 이름 → 공유 */
export function DoneA({ data }: { data: DoneData }) {
  const { question: q, myAnswer, ranks, matches } = data;
  const visible = !myAnswer.is_pending && !myAnswer.is_hidden;
  return (
    <div className={`${catClass(q.category)} mx-auto flex min-h-dvh max-w-[480px] flex-col gap-4 pb-8`}>
      <TrackView event="match_view" params={{ question_id: q.id, matched: matches?.total ?? 0 }} />
      <header className="flex h-14 items-center justify-between px-1">
        <span className="pl-3 text-caption text-ink-muted">{q.title}</span>
        <Link className="pk-icon-btn" href={`/q/${q.id}`} aria-label="닫기">
          <Icon name="close" />
        </Link>
      </header>

      <section className="mx-4 rounded-lg border-2 border-pick bg-card p-5" aria-label={copy.match.title}>
        {!visible ? (
          <p className="text-body text-ink-muted">{copy.detail.pending}</p>
        ) : matches === null ? (
          <p className="text-title">{copy.match.first}</p>
        ) : (
          <>
            <p className="text-label text-ink-muted">{copy.match.title}</p>
            <p className="pk-num text-display-xl">{copy.match.count(matches.total)}</p>
            {matches.total === 0 && <p className="text-caption text-ink-muted">{copy.match.none}</p>}
          </>
        )}
        <ul className="mt-4 flex flex-col">
          {ranks.map((r, i) => {
            const isFirst = r.mentions <= 1 || r.rank == null;
            return (
              <li key={r.item_id} className={`flex flex-col gap-0.5 py-3 ${i > 0 ? "border-t border-line" : ""}`}>
                <span className="flex items-center gap-2 text-body-lg !font-semibold">
                  {r.raw_text}
                  {isFirst && <Chip variant="quiet">{copy.match.firstChip}</Chip>}
                </span>
                <span className="pk-num text-caption text-ink-muted">{isFirst ? copy.match.itemFirst : copy.match.itemRank(r.rank!, r.mentions)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {matches && matches.top.length > 0 && (
        <section className="flex flex-col gap-3 px-4" aria-label={copy.match.topMatches}>
          <h2 className="text-title">{copy.match.topMatches}</h2>
          {matches.top.map((m) => (
            <AnswerCard key={m.answer.id} answer={m.answer} liked={false} overlap={m.overlap} showMenu={false} />
          ))}
        </section>
      )}

      <section className="mx-4 rounded-lg border border-line bg-card p-5">
        <NicknameA initial={data.nickname} />
      </section>

      <div className="px-4">
        <ListShareActions answerId={myAnswer.id} questionTitle={q.title} cardStyle="A" />
      </div>

      <nav className="flex flex-col gap-2 px-4" aria-label="다음 행동">
        <Link className="pk-btn pk-btn-outline pk-btn-block" href={`/q/${q.id}/result`}>
          {copy.match.seeAll}
        </Link>
        {q.series ? (
          <p className="text-center text-caption text-ink-muted">{copy.match.nextSeries(q.series.name)}</p>
        ) : null}
        {data.next && (
          <Link className="pk-btn pk-btn-ghost !text-ink" href={`/q/${data.next.id}`}>
            {copy.match.nextQuestion} · {data.next.title}
          </Link>
        )}
      </nav>
      <p className="px-4 text-center text-caption text-ink-muted">답변 {fmt(data.count)}개</p>
    </div>
  );
}
