"use client";

import { copy } from "@/lib/copy";
import { useShare } from "@/hooks/useShare";
import { Toast } from "./ShareButton";

/** S-03 결과 카드 저장 + 링크 복사 (A안 버튼 모양). C안은 SlideButton 으로 같은 동작을 부른다 */
export function ResultShareRow({ questionId, variant }: { questionId: number; variant: "A" | "C" }) {
  const sh = useShare();
  return (
    <div className="flex gap-2">
      <button
        type="button"
        className="pk-btn pk-btn-primary flex-[1.4] !px-3"
        disabled={sh.saving}
        onClick={() => sh.saveImage(`/q/${questionId}/result-card?style=${variant}`, "pickorea-result.png", "result_card_save", { question_id: questionId })}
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
