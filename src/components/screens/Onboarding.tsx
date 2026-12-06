"use client";

import Link from "next/link";
import { copy } from "@/lib/copy";
import { useOnboarding } from "@/hooks/useOnboarding";

/** O-10 첫 방문 안내 (홈 맨 위 검정 카드): 질문 두 줄 + 3단계 + [오늘의 질문에 답하기] [닫기] */
export function Onboarding({ ctaHref }: { ctaHref?: string }) {
  const { show, dismiss } = useOnboarding("home");
  if (!show) return null;
  const [l1, l2] = copy.onboarding.title.split("\n");
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-ink p-5 text-on-ink" aria-label={copy.onboarding.kicker}>
      <p className="text-[12px] font-semibold leading-4 text-on-ink/75">{copy.onboarding.kicker}</p>
      <p className="text-[20px] font-bold leading-7">
        {l1}
        <br />
        {l2}
      </p>
      <ol className="grid grid-cols-3 gap-2 text-caption">
        {copy.onboarding.steps.map((s, i) => (
          <li key={s} className="border-t border-on-ink/20 pt-2">
            <b className="pk-num block text-[20px] font-extrabold leading-7">{i + 1}</b>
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
        <button type="button" className="pk-btn bg-transparent !px-4 text-on-ink/75" onClick={() => dismiss("close")}>
          {copy.onboarding.close}
        </button>
      </div>
    </section>
  );
}
