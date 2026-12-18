"use client";

import { useState, useTransition } from "react";
import { decideMerge, reviewAnswer, type ModResult } from "@/app/actions/adminModeration";
import { Result } from "./ui";

type Act = { label: string; ask?: string; primary?: boolean; run: () => Promise<ModResult> };

function Buttons({ acts }: { acts: Act[] }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<ModResult>({});
  const go = (a: Act) => {
    if (a.ask && !confirm(a.ask)) return;
    start(async () => {
      try {
        setState(await a.run());
      } catch {
        setState({ error: "잠시 후 다시 시도해 주세요" });
      }
    });
  };
  return (
    <div className="flex flex-none flex-wrap items-center gap-2">
      <Result state={state} />
      {acts.map((a) => (
        <button key={a.label} type="button" className={`pk-btn ${a.primary ? "pk-btn-primary" : "pk-btn-outline"} !h-11 !px-4`} disabled={pending} onClick={() => go(a)}>
          {a.label}
        </button>
      ))}
    </div>
  );
}

/** 신고·보류된 답: 보이기 / 숨기기. 지금 상태와 같은 쪽은 '처리 완료'로 남기기만 한다 */
export function ReviewButtons({ id, hidden, pending }: { id: string; hidden: boolean; pending: boolean }) {
  const show: Act = { label: hidden || pending ? "보이기" : "문제없음", run: () => reviewAnswer(id, false) };
  const hide: Act = { label: hidden ? "숨김 유지" : "숨기기", ask: hidden ? undefined : "이 답을 숨길까요? 사이트와 순위에서 빠져요", run: () => reviewAnswer(id, true) };
  return <Buttons acts={hidden ? [hide, show] : [show, hide]} />;
}

/** 병합 후보: 합치기(되돌릴 수 없음) / 따로 두기 */
export function MergeButtons({ id, keep, drop }: { id: number; keep: string; drop: string }) {
  return (
    <Buttons
      acts={[
        { label: "따로 두기", run: () => decideMerge(id, "kept") },
        {
          label: "합치기",
          primary: true,
          ask: `"${drop}"을(를) "${keep}"(으)로 합칠까요?\n\n합치면 되돌릴 수 없어요. 답 카드의 원문은 그대로예요`,
          run: () => decideMerge(id, "merged"),
        },
      ]}
    />
  );
}

/** 따로 둔 후보를 다시 검토 목록으로 */
export function ReopenMerge({ id }: { id: number }) {
  return <Buttons acts={[{ label: "다시 검토", run: () => decideMerge(id, "pending") }]} />;
}

/** 처리한 답의 결정을 바꾼다 */
export function ToggleHidden({ id, hidden }: { id: string; hidden: boolean }) {
  return (
    <Buttons
      acts={[
        hidden
          ? { label: "다시 보이기", run: () => reviewAnswer(id, false) }
          : { label: "숨기기", ask: "이 답을 숨길까요? 사이트와 순위에서 빠져요", run: () => reviewAnswer(id, true) },
      ]}
    />
  );
}
