"use client";

import { copy } from "@/lib/copy";
import { fmt, TOP_MIN_ANSWERS } from "@/lib/format";
import type { ResultData } from "@/lib/screens";
import { useShare } from "@/hooks/useShare";
import { TrackView } from "@/components/ui/TrackView";
import { BoardingPass } from "./BoardingPass";
import { SlideButton } from "./SlideButton";
import { ToastC } from "./bits";

/** S2 결과 탭 (C안): BoardingPass → 의외의 선택 칩 → 밀어서 결과 카드 저장 */
export function ResultC({ data }: { data: ResultData }) {
  const { question: q, count, ready, top, surprises } = data;
  const sh = useShare();
  return (
    <div className="flex flex-col gap-4 px-4 pt-4">
      <TrackView event="result_tab_view" params={{ question_id: q.id }} />
      {!ready ? (
        <section className="c-mini flex flex-col gap-2 p-5">
          <p className="text-[18px] font-extrabold">{copy.result.collecting(TOP_MIN_ANSWERS)}</p>
          <p className="c-muted text-[14px] font-bold">{copy.result.collectingNow(count)}</p>
          <div className="c-bar">
            <span style={{ width: `${Math.min(100, (count / TOP_MIN_ANSWERS) * 100)}%` }} />
          </div>
        </section>
      ) : top.length === 0 ? (
        <p className="c-mini p-5 text-[15px] font-bold">{copy.result.noTop}</p>
      ) : (
        <>
          <BoardingPass data={data} />
          {surprises.length > 0 && (
            <section className="flex flex-col gap-2" aria-label={copy.result.surprises}>
              <h2 className="c-label c-on-blue-muted">{copy.result.surprises}</h2>
              <ul className="flex flex-wrap gap-2">
                {surprises.map((s) => (
                  <li key={s.item_id} className="rounded-full bg-[rgba(255,255,255,.18)] px-3.5 py-2 text-[14px] font-bold">
                    {s.display_name} <span className="c-num text-[12px] !tracking-normal opacity-80">{fmt(s.mentions)}명</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <SlideButton
            name="result_card"
            label={copy.result.slideSave}
            resetSignal={sh.saving ? null : "idle"}
            onComplete={() => sh.saveImage(`/q/${q.id}/result-card?style=C`, "pickorea-result.png", "result_card_save", { question_id: q.id })}
          />
          <button type="button" className="c-btn c-btn-glass" onClick={() => sh.copyLink(`/q/${q.id}/result`, { question_id: q.id, from: "result" })}>
            {copy.share.copyLink}
          </button>
        </>
      )}
      {sh.toast && <ToastC>{sh.toast}</ToastC>}
    </div>
  );
}
