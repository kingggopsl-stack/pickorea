"use client";

import Link from "@/components/ui/Link";
import { useEffect, useRef } from "react";
import { copy } from "@/lib/copy";
import { Icon } from "@/components/ui/Icon";
import { Picky } from "@/components/about/Characters";

/** v2.4 ? 이용 방법 시트: 3단계(적기·구경·비교) + 소개 전체 보기 한 줄 + [확인]. 설정 › 이용 방법에서 연다 */
export function HelpSheet({ onClose }: { onClose: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pk-help-title"
        className="pk-sheet-up w-full max-w-[480px] rounded-t-xl bg-card px-6 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-5 h-1 w-10 rounded-pill bg-line" aria-hidden="true" />
        <h2 id="pk-help-title" className="text-title-lg !font-extrabold">
          {copy.help.title}
        </h2>
        <ol className="mt-3">
          {copy.help.steps.map(([title, desc], i) => (
            <li key={title} className="grid grid-cols-[32px_1fr] items-start gap-3 py-2.5">
              <b className="pk-num flex h-8 w-8 items-center justify-center rounded-pill bg-card-sunken text-[14px] font-extrabold">{i + 1}</b>
              <span>
                <span className="block text-body-lg !font-bold">{title}</span>
                <span className="block text-[14px] leading-5 text-ink-muted">{desc}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link href="/about?from=help_sheet" className="mt-3 flex min-h-[56px] items-center gap-3 border-t border-line pt-3" onClick={onClose}>
          <Picky size={26} label={null} />
          <span className="flex-1 text-[15px] font-bold">{copy.help.aboutLink}</span>
          <Icon name="back" size={20} className="rotate-180 text-ink-muted" />
        </Link>
        <button ref={okRef} type="button" className="pk-btn pk-btn-primary pk-btn-block mt-4 !h-[52px] !text-[16px]" onClick={onClose}>
          {copy.help.ok}
        </button>
      </section>
    </div>
  );
}
