"use client";

import { useState } from "react";
import { track, type EventName } from "@/lib/analytics";
import { copy } from "@/lib/copy";

/**
 * 카드 저장·링크 복사·Threads 공유 (A·C 공통).
 * Threads 링크에는 ?v= 를 붙이지 않는다 (무작위 배정 유지, handoff §3).
 */
export function useShare() {
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };
  const abs = (path: string) => {
    const u = new URL(path, location.origin);
    u.searchParams.delete("v");
    return u.toString();
  };

  async function saveImage(cardUrl: string, filename: string, event: EventName, params: Record<string, string | number> = {}) {
    setSaving(true);
    track(event, params);
    try {
      // 모바일: 공유 시트로 이미지 저장 (iOS 사진 저장, 인스타 스토리)
      const blob = await (await fetch(cardUrl)).blob();
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const a = document.createElement("a");
        a.href = `${cardUrl}${cardUrl.includes("?") ? "&" : "?"}download=1`;
        a.download = filename;
        a.click();
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.open(cardUrl, "_blank");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink(path: string, params: Record<string, string | number> = {}) {
    const url = abs(path);
    try {
      await navigator.clipboard.writeText(url);
      flash(copy.share.copied);
    } catch {
      prompt(copy.share.copyPrompt, url);
    }
    track("link_copy", params);
  }

  function threads(path: string, text: string, params: Record<string, string | number> = {}) {
    track("threads_share", params);
    const url = `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(abs(path))}`;
    window.open(url, "_blank", "noopener");
  }

  return { toast, saving, flash, saveImage, copyLink, threads };
}
