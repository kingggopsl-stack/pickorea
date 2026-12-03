"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { Toast } from "./ShareButton";

/** S4: [카드 저장] [링크 복사] [Threads에 공유] */
export function ShareActions({ answerId, questionTitle }: { answerId: string; questionTitle: string }) {
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };
  const answerUrl = () => new URL(`/a/${answerId}`, location.origin).toString();

  async function saveCard() {
    setSaving(true);
    track("card_save", { answer_id: answerId });
    const cardUrl = `/a/${answerId}/card`;
    try {
      // 모바일: 공유 시트로 이미지 저장 (iOS 사진 저장, 인스타 스토리)
      const blob = await (await fetch(cardUrl)).blob();
      const file = new File([blob], "pickorea-card.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const a = document.createElement("a");
        a.href = `${cardUrl}?download=1`;
        a.download = "pickorea-card.png";
        a.click();
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.open(cardUrl, "_blank");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(answerUrl());
      flash("링크를 복사했어요");
    } catch {
      prompt("이 링크를 복사하세요", answerUrl());
    }
    track("link_copy", { answer_id: answerId, from: "done" });
  }

  function threads() {
    track("threads_share", { answer_id: answerId });
    const text = `${questionTitle} 내 리스트`;
    const url = `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(answerUrl())}`;
    window.open(url, "_blank", "noopener");
  }

  return (
    <div className="flex flex-col gap-2 px-4 pt-5">
      <button type="button" className="pk-btn pk-btn-primary pk-btn-block" onClick={saveCard} disabled={saving}>
        {saving ? "카드 만드는 중…" : "카드 저장"}
      </button>
      <div className="flex gap-2">
        <button type="button" className="pk-btn pk-btn-outline flex-1 !px-3" onClick={copyLink}>
          링크 복사
        </button>
        <button type="button" className="pk-btn pk-btn-outline flex-1 !px-3" onClick={threads}>
          Threads에 공유
        </button>
      </div>
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}
