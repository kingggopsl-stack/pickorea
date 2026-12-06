"use client";

import { useEffect } from "react";
import { copy } from "@/lib/copy";
import { useOnboarding } from "@/hooks/useOnboarding";

/** O-10 첫 방문 안내 (C안): 반투명 띠 + 3단계 + "밀거나 눌러서 답해요". 보이는 동안 손잡이 시범을 켠다 */
export function OnboardingC({ where, onShow }: { where: "home" | "question"; onShow?: (shown: boolean) => void }) {
  const { show, dismiss } = useOnboarding(where);
  useEffect(() => onShow?.(show), [show, onShow]);
  if (!show) return null;
  return (
    <section className="flex flex-col gap-3 rounded-[22px] bg-[rgba(255,255,255,.16)] p-5" aria-label="처음 오셨나요">
      <p className="text-[18px] leading-[26px] font-extrabold tracking-[-0.03em]">{copy.onboarding.title}</p>
      <ol className="flex flex-col gap-1.5">
        {copy.onboarding.steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-[15px] font-bold">
            <span className="c-num inline-flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#D7FF3A] text-[13px] !tracking-normal text-[#111]">
              {i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <p className="text-[15px] font-extrabold text-[#D7FF3A]">{copy.onboarding.slideHint}</p>
      <button type="button" className="c-btn c-btn-glass self-start !h-11" onClick={() => dismiss("close")}>
        {copy.onboarding.close}
      </button>
    </section>
  );
}
