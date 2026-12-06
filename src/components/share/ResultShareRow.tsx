"use client";

import { copy } from "@/lib/copy";
import { useShare } from "@/hooks/useShare";
import { Toast } from "./ShareButton";

/** S-03 결과 카드 저장 + 링크 복사 */
export function ResultShareRow({ questionId }: { questionId: number }) {
  const sh = useShare();
  return (
    <div className="flex gap-2">
      <button
        type="button"
        className="pk-btn pk-btn-primary flex-[1.4] !px-3"
        disabled={sh.saving}
        onClick={() => sh.saveImage(`/q/${questionId}/result-card`, "pickorea-result.png", "result_card_save", { question_id: questionId })}
      >
        {sh.saving ? copy.share.saving : copy.result.saveCard}
      </button>
      <button type="button" className="pk-btn pk-btn-outline flex-1 !px-3" onClick={() => sh.copyLink(`/q/${questionId}/result`, { question_id: questionId, from: "result" })}>
        {copy.share.copyLink}
      </button>
      {sh.toast && <Toast>{sh.toast}</Toast>}
    </div>
  );
}
