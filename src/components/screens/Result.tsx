import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { basisText, fmt, splitItemName, TOP_MIN_ANSWERS } from "@/lib/format";
import type { ResultData } from "@/lib/screens";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { RankCollecting, RankList } from "@/components/rank/RankList";
import { TrackView } from "@/components/ui/TrackView";
import { ResultShareRow } from "@/components/share/ResultShareRow";

/** S2 결과 탭: 가장 많이 겹친 선택 → TOP 10 → 의외의 선택 → 집계 기준 → [결과 카드 저장] [링크 복사] */
export function Result({ data }: { data: ResultData }) {
  const { question: q, count, ready, top, first, surprises, myItemIds } = data;
  return (
    <div className={`${catClass(q.category)} flex flex-col gap-3 px-4 pt-3`}>
      <TrackView event="result_tab_view" params={{ question_id: q.id }} />
      {!ready ? (
        <RankCollecting count={count} min={TOP_MIN_ANSWERS} />
      ) : top.length === 0 || !first ? (
        <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">{copy.result.noTop}</p>
      ) : (
        <>
          <TopPick name={first.display_name} total={count} picked={first.mentions} category={q.category} />

          <RankList rows={top} total={count} myItemIds={myItemIds} title={copy.result.top10} foldAfter={6} basis={false} />

          {surprises.length > 0 && (
            <section className="flex flex-col gap-3 rounded-lg border border-line bg-card p-5" aria-label={copy.result.surprises}>
              <div className="flex items-center justify-between">
                <h2 className="text-title">{copy.result.surprises}</h2>
                <a className="inline-flex min-h-11 items-center text-caption text-ink-muted" href={`/q/${q.id}`}>
                  {copy.result.moreSurprises}
                </a>
              </div>
              <p className="-mt-3 text-caption text-ink-muted">{copy.result.surprisesHint}</p>
              <ul className="flex flex-wrap gap-2">
                {surprises.map((s) => (
                  <li key={s.item_id} className="inline-flex h-9 items-center rounded-pill border border-line bg-card px-3.5 text-[14px] font-semibold">
                    {s.display_name}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="pk-num text-center text-[12px] leading-4 text-ink-muted">{basisText(count)}</p>
          <ResultShareRow questionId={q.id} />
        </>
      )}
    </div>
  );
}

/** 가장 많이 겹친 선택: 항목명(부제 분리) + "n명 중 m명이 선택" */
function TopPick({ name, total, picked, category }: { name: string; total: number; picked: number; category: ResultData["question"]["category"] }) {
  const [title, sub] = splitItemName(name);
  return (
    <section className="relative flex flex-col gap-1.5 overflow-hidden rounded-lg bg-cat-soft p-6" aria-label={copy.result.topPick}>
      <p className="relative z-[1] text-caption !font-semibold">{copy.result.topPick}</p>
      <p className="relative z-[1] mt-1.5 text-[32px] font-extrabold leading-[38px] tracking-[-0.02em]">{title}</p>
      {sub && <p className="relative z-[1] text-body text-ink-muted">{sub}</p>}
      <p className="pk-num relative z-[1] mt-3.5 text-body !font-semibold">
        {fmt(total)}명 중 <b className="text-title-lg !font-extrabold">{fmt(picked)}명</b>이 선택
      </p>
      <CategoryShape category={category} className="absolute -right-5 -bottom-5 h-[120px] w-[120px] fill-cat" />
    </section>
  );
}
