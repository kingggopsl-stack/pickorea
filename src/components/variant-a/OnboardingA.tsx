"use client";

import Link from "next/link";
import { copy } from "@/lib/copy";
import { useOnboarding } from "@/hooks/useOnboarding";

/** O-10 첫 방문 안내 (A안: 검정 카드, 3단계 + [오늘의 질문에 답하기] [닫기]) */
export function OnboardingA({ where, ctaHref }: { where: "home" | "question"; ctaHref?: string }) {
  const { show, dismiss } = useOnboarding(where);
  if (!show) return null;
  return (
    <section className="flex flex-col gap-4 rounded-lg bg-ink p-5 text-on-ink" aria-label="처음 오셨나요">
      <p className="text-title">{copy.onboarding.title}</p>
      <ol className="flex flex-col gap-2">
        {copy.onboarding.steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-body">
            <span className="pk-num inline-flex h-6 w-6 flex-none items-center justify-center rounded-pill bg-on-ink text-caption !font-bold text-ink">
              {i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        {ctaHref && (
          <Link className="pk-btn flex-1 bg-on-ink !text-ink" href={ctaHref} onClick={() => dismiss("cta")}>
            {copy.onboarding.cta}
          </Link>
        )}
        <button type="button" className="pk-btn border-on-ink/40 bg-transparent text-on-ink" onClick={() => dismiss("close")}>
          {copy.onboarding.close}
        </button>
      </div>
    </section>
  );
}
