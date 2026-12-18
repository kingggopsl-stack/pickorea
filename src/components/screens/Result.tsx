import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { basisText, fmt, splitItemName, TOP_MIN_ANSWERS } from "@/lib/format";
import type { ResultData } from "@/lib/screens";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { Icon } from "@/components/ui/Icon";
import { RankCollecting, RankList } from "@/components/rank/RankList";
import { TrackView } from "@/components/ui/TrackView";
import { ResultShareRow } from "@/components/share/ResultShareRow";

/** S2 결과 탭: 가장 많이 겹친 선택 → TOP 10 → 의외의 선택 → 집계 기준 → [결과 카드 저장] [링크 복사] */
export function Result({ data }: { data: ResultData }) {
  const { question: q, count, ready, top, first, surprises, myItemIds, editorPick } = data;
  return (
    <div className={`${catClass(q.category)} flex flex-col gap-3 px-4 pt-3`}>
      <TrackView event="result_tab_view" params={{ question_id: q.id }} />
      {!ready ? (
        <>
          <RankCollecting count={count} min={TOP_MIN_ANSWERS} />
          {editorPick && <EditorPick pick={editorPick} />}
        </>
      ) : top.length === 0 || !first ? (
        <>
          <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">{copy.result.noTop}</p>
          {editorPick && <EditorPick pick={editorPick} folded />}
        </>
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

          {editorPick && <EditorPick pick={editorPick} folded />}

          <p className="pk-num text-center text-[12px] leading-4 text-ink-muted">{basisText(count)}</p>
          <ResultShareRow questionId={q.id} />
        </>
      )}
    </div>
  );
}

/**
 * 에디터 픽: 운영자가 고른 답. 실제 답이 10개 미만이면 펼쳐서, 10개 이상이면 순위 아래 접힌 칸으로.
 * 순위와 섞이지 않게 번호 없이 점으로 나열하고 "순위에는 들어가지 않아요"를 함께 적는다
 */
function EditorPick({ pick, folded = false }: { pick: NonNullable<ResultData["editorPick"]>; folded?: boolean }) {
  const body = (
    <>
      <p className="text-caption text-ink-muted">{copy.result.editorPickHint}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {pick.items.map((it, i) => (
          <li key={i} className="flex items-center gap-2 text-body-lg">
            <span aria-hidden className="h-2 w-2 flex-none rounded-full bg-cat" />
            <span className="min-w-0 break-words">{it}</span>
          </li>
        ))}
      </ul>
      {pick.note && <p className="mt-3 text-body text-ink-muted">{pick.note}</p>}
    </>
  );
  if (!folded)
    return (
      <section className="rounded-lg border border-line bg-card p-5" aria-label={copy.result.editorPick}>
        <h2 className="mb-1 text-title">{copy.result.editorPick}</h2>
        {body}
      </section>
    );
  return (
    <details className="group rounded-lg border border-line bg-card px-5">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-title [&::-webkit-details-marker]:hidden">
        {copy.result.editorPick}
        <Icon name="back" size={20} className="flex-none -rotate-90 text-ink-muted group-open:rotate-90" />
      </summary>
      <div className="pb-5">{body}</div>
    </details>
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
