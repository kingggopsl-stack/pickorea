"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { track } from "@/lib/analytics";

/** 헤더의 공유 아이콘: 기기 공유 시트, 없으면 링크 복사 */
export function ShareButton({ path, title, label = "공유" }: { path: string; title: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function onClick() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* 취소하면 아무것도 하지 않음 */
        return;
      }
    }
    await navigator.clipboard?.writeText(url);
    track("link_copy", { path });
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }
  return (
    <>
      <button type="button" className="pk-icon-btn" aria-label={label} onClick={onClick}>
        <Icon name="share" />
      </button>
      {copied && <Toast>링크를 복사했어요</Toast>}
    </>
  );
}

export function Toast({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="fixed inset-x-0 bottom-28 z-50 flex justify-center px-4">
      <span className="rounded-pill bg-ink px-4 py-2.5 text-body text-on-ink shadow-menu">{children}</span>
    </div>
  );
}
