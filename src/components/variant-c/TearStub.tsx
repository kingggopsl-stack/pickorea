"use client";

import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/analytics";
import { copy } from "@/lib/copy";
import { useShare } from "@/hooks/useShare";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ToastC } from "./bits";

/**
 * TearStub: 티켓 아래 칸이 절취선을 따라 떨어져 나가며 공유 시트가 열린다.
 * 스와이프 없이 [떼어서 공유] 버튼으로 실행 (쉬운 길 규칙 2). 동작 줄이기면 바로 시트.
 */
export function TearStub({ answerId, questionId, questionTitle, children }: { answerId: string; questionId: number; questionTitle: string; children: React.ReactNode }) {
  const [torn, setTorn] = useState(false);
  const [sheet, setSheet] = useState(false);
  const reduced = useReducedMotion();
  const sh = useShare();

  function tear() {
    track("stub_tear", { question_id: questionId });
    setTorn(true);
    setTimeout(() => setSheet(true), reduced ? 0 : 600);
  }

  return (
    <>
      <div className={`c-stub ${torn ? "is-torn" : ""}`} aria-hidden={torn}>
        {children}
      </div>
      <div className="flex flex-col gap-2 px-4 pt-4">
        <button type="button" className="c-btn c-btn-lime w-full !h-14 !text-[16px]" onClick={tear}>
          {copy.match.tear}
        </button>
        <Link className="c-btn c-btn-glass w-full" href={`/q/${questionId}/result`}>
          {copy.match.seeResult}
        </Link>
      </div>
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(0,0,0,.45)]" onClick={() => (setSheet(false), setTorn(false))}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="공유"
            className="flex w-full max-w-[480px] flex-col gap-2 rounded-t-[28px] bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))] text-[#111]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="c-btn c-btn-ink w-full"
              disabled={sh.saving}
              onClick={() => sh.saveImage(`/a/${answerId}/card?style=C`, "pickorea-card.png", "card_save", { answer_id: answerId })}
            >
              {sh.saving ? copy.share.saving : copy.share.saveListCard}
            </button>
            <button type="button" className="c-btn c-btn-line w-full" onClick={() => sh.copyLink(`/a/${answerId}`, { answer_id: answerId, from: "done" })}>
              {copy.share.copyLink}
            </button>
            <button type="button" className="c-btn c-btn-line w-full" onClick={() => sh.threads(`/a/${answerId}`, copy.share.threadsText(questionTitle), { answer_id: answerId })}>
              {copy.share.threads}
            </button>
          </div>
        </div>
      )}
      {sh.toast && <ToastC>{sh.toast}</ToastC>}
    </>
  );
}
