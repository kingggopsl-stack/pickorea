import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt, TOP_MIN_ANSWERS } from "@/lib/format";
import type { ResultData } from "@/lib/screens";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { RankCollecting, RankList } from "@/components/rank/RankList";
import { TrackView } from "@/components/ui/TrackView";
import { ResultShareRow } from "@/components/share/ResultShareRow";

/** S2 결과 탭 (A안): 가장 많이 겹친 선택 → TOP 10 → 의외의 선택 → 집계 기준 → [결과 카드 저장] [링크 복사] */
export function ResultA({ data }: { data: ResultData }) {
  const { question: q, count, ready, top, first, surprises, myItemIds } = data;
  return (
    <div className={`${catClass(q.category)} flex flex-col gap-4 px-4 pt-4`}>
      <TrackView event="result_tab_view" params={{ question_id: q.id }} />
      {!ready ? (
        <RankCollecting count={count} min={TOP_MIN_ANSWERS} />
      ) : top.length === 0 || !first ? (
        <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">{copy.result.noTop}</p>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-lg bg-cat-soft p-6" aria-label={copy.result.topPick}>
            <p className="relative z-[1] text-caption text-ink-muted">{copy.result.topPick}</p>
            <p className="relative z-[1] mt-2 text-title-lg">{first.display_name}</p>
            <p className="pk-num relative z-[1] mt-1 text-body text-ink">{copy.result.ofTotal(count, first.mentions)}</p>
            <CategoryShape category={q.category} className="pk-shape !h-28 !w-28" />
          </section>

          <h2 className="text-title">{copy.result.top10}</h2>
          <RankList rows={top} total={count} myItemIds={myItemIds} />

          {surprises.length > 0 && (
            <section className="flex flex-col gap-3" aria-label={copy.result.surprises}>
              <h2 className="text-title">{copy.result.surprises}</h2>
              <ul className="flex flex-wrap gap-2">
                {surprises.map((s) => (
                  <li key={s.item_id} className="rounded-pill border border-line bg-card px-4 py-2 text-body">
                    {s.display_name} <span className="pk-num text-caption text-ink-muted">{fmt(s.mentions)}명</span>
                  </li>
                ))}
              </ul>
              <a className="self-start text-caption !font-semibold text-ink-muted underline" href={`/q/${q.id}`}>
                {copy.result.moreSurprises}
              </a>
            </section>
          )}

          <ResultShareRow questionId={q.id} variant="A" />
        </>
      )}
    </div>
  );
}
