"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPick, deletePick, setPickPublished, type PickResult } from "@/app/actions/adminPicks";
import { Result } from "./ui";

function useRun() {
  const [pending, start] = useTransition();
  const [state, setState] = useState<PickResult>({});
  const run = (fn: () => Promise<PickResult>, done?: () => void) =>
    start(async () => {
      let r: PickResult;
      try {
        r = await fn();
      } catch (e) {
        // 화면을 옮기는 것(redirect)은 오류가 아니다. Next 가 처리하게 넘긴다
        if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT")) throw e;
        r = { error: "잠시 후 다시 시도해 주세요" };
      }
      setState(r ?? {});
      if (r && !r.error) done?.();
    });
  return { pending, state, run };
}

export function StartPick({ questionId, again }: { questionId: number; again: boolean }) {
  const { pending, state, run } = useRun();
  return (
    <div className="flex flex-none flex-wrap items-center gap-2">
      <Result state={state} />
      <button type="button" className={`pk-btn ${again ? "pk-btn-ghost" : "pk-btn-outline"} !h-11 !px-4`} disabled={pending} onClick={() => run(() => createPick(questionId))}>
        {again ? "한 편 더 쓰기" : "이 질문으로 쓰기"}
      </button>
    </div>
  );
}

/** 초안: 지우기 / 발행한 편: 내리기 */
export function PickManage({ id, title, published }: { id: number; title: string; published: boolean }) {
  const { pending, state, run } = useRun();
  const act = () => {
    const ask = published ? "사이트에서 내릴까요? 글은 초안으로 남아요" : "초안을 지울까요? 되돌릴 수 없어요";
    if (confirm(`"${title}"\n\n${ask}`)) run(() => (published ? setPickPublished(id, false) : deletePick(id)));
  };
  return (
    <div className="flex flex-none flex-wrap items-center gap-2">
      <Result state={state.error ? state : {}} />
      <button type="button" className="pk-btn pk-btn-outline !h-11 !px-4" disabled={pending} onClick={act}>
        {published ? "내리기" : "지우기"}
      </button>
    </div>
  );
}

export function PublishPick({ id, title, disabled }: { id: number; title: string; disabled: boolean }) {
  const router = useRouter();
  const { pending, state, run } = useRun();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Result state={state} />
      <button
        type="button"
        className="pk-btn pk-btn-primary"
        disabled={disabled || pending}
        onClick={() => confirm(`"${title}"\n\n지금 발행할까요? 바로 사이트에 보여요`) && run(() => setPickPublished(id, true), () => router.push("/admin/picks"))}
      >
        {pending ? "발행하는 중…" : "발행하기"}
      </button>
    </div>
  );
}
