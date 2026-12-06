"use client";

import { copy } from "@/lib/copy";
import { useShare } from "@/hooks/useShare";
import { Toast } from "./ShareButton";

/** S4 [내 리스트 카드 저장] [링크 복사] [Threads 공유] (A안 모양) */
export function ListShareActions({ answerId, questionTitle, cardStyle = "A" }: { answerId: string; questionTitle: string; cardStyle?: "A" | "C" }) {
  const sh = useShare();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="pk-btn pk-btn-primary pk-btn-block"
        disabled={sh.saving}
        onClick={() => sh.saveImage(`/a/${answerId}/card?style=${cardStyle}`, "pickorea-card.png", "card_save", { answer_id: answerId })}
      >
        {sh.saving ? copy.share.saving : copy.share.saveListCard}
      </button>
      <div className="flex gap-2">
        <button type="button" className="pk-btn pk-btn-outline flex-1 !px-3" onClick={() => sh.copyLink(`/a/${answerId}`, { answer_id: answerId, from: "done" })}>
          {copy.share.copyLink}
        </button>
        <button type="button" className="pk-btn pk-btn-outline flex-1 !px-3" onClick={() => sh.threads(`/a/${answerId}`, copy.share.threadsText(questionTitle), { answer_id: answerId })}>
          {copy.share.threads}
        </button>
      </div>
      {sh.toast && <Toast>{sh.toast}</Toast>}
    </div>
  );
}
