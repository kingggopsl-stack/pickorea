"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { copy } from "@/lib/copy";
import { useOnboarding } from "@/hooks/useOnboarding";
import { Icon } from "@/components/ui/Icon";
import { HelpSheet } from "./HelpSheet";

const STEP_BG = ["pk-cat-memory", "pk-cat-food", "pk-cat-daily"];

/** O-10 헤더 ? 버튼 + 첫 방문 팝업(바텀시트) + 닫은 뒤 말풍선 1회. ?는 이용 방법 시트(v2.4)를 연다 */
export function HelpOnboarding({ ctaHref }: { ctaHref?: string }) {
  const { show, tip, help, dismiss, open, closeHelp } = useOnboarding();
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const [l1, l2] = copy.onboarding.title.split("\n");

  useEffect(() => {
    if (!show) return;
    ctaRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss("close");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show, dismiss]);

  return (
    <>
      <span className="relative">
        <button type="button" className="pk-icon-btn" aria-label={copy.onboarding.help} onClick={open}>
          <Icon name="help" size={22} />
        </button>
        {tip && (
          <span
            role="status"
            className="pk-tip absolute top-[50px] right-0 z-40 w-[210px] rounded-md bg-ink px-3 py-2.5 text-caption !font-semibold text-on-ink"
          >
            {copy.onboarding.tip}
            <span className="absolute -top-1.5 right-4 h-3 w-3 rotate-45 bg-ink" aria-hidden="true" />
          </span>
        )}
      </span>

      {help && <HelpSheet onClose={closeHelp} />}

      {show && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onClick={() => dismiss("close")}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={copy.onboarding.kicker}
            className="pk-sheet-up w-full max-w-[480px] rounded-t-xl bg-card px-5 pt-3 pb-[calc(28px+env(safe-area-inset-bottom))] shadow-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-pill bg-line" aria-hidden="true" />
            <p className="text-caption !font-bold text-ink-muted">{copy.onboarding.kicker}</p>
            <h2 className="mt-1.5 mb-2.5 text-title-lg !font-extrabold">
              {l1}
              <br />
              {l2}
            </h2>
            <ol>
              {copy.onboarding.steps.map(([title, desc], i) => (
                <li key={title} className={`grid grid-cols-[44px_1fr] items-center gap-3.5 py-3 ${i ? "border-t border-card-sunken" : ""}`}>
                  <b className={`pk-num flex h-11 w-11 items-center justify-center rounded-[14px] bg-cat-soft text-[20px] font-extrabold ${STEP_BG[i]}`}>{i + 1}</b>
                  <span>
                    <span className="block text-body-lg !font-bold">{title}</span>
                    <span className="block text-[14px] leading-5 text-ink-muted">{desc}</span>
                  </span>
                </li>
              ))}
            </ol>
            {ctaHref && (
              <Link ref={ctaRef} className="pk-btn pk-btn-primary pk-btn-block mt-4 !h-[52px] !text-[16px]" href={ctaHref} onClick={() => dismiss("cta")}>
                {copy.onboarding.cta}
              </Link>
            )}
            <button type="button" className="pk-btn pk-btn-ghost pk-btn-block mt-2 !h-12" onClick={() => dismiss("close")}>
              {copy.onboarding.close}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
