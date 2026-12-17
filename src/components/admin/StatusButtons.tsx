"use client";

import { useState, useTransition } from "react";
import { setQuestionStatus, type AdminResult } from "@/app/actions/admin";
import type { Status } from "@/lib/admin/question";
import { Result } from "./ui";

type Act = { to: Exclude<Status, "draft">; label: string; ask: string };
const OPEN: Act = { to: "open", label: "지금 열기", ask: "지금 바로 공개할까요? 시작 시각이 지금으로 바뀌어요" };
const CLOSE: Act = { to: "closed", label: "지금 마감", ask: "지금 마감할까요? 다시 열려면 마감 시각을 고쳐야 해요" };
const HIDE: Act = { to: "hidden", label: "숨기기", ask: "숨기면 사이트 어디에도 나오지 않아요. 숨길까요?" };
const SHOW: Act = { to: "scheduled", label: "공개하기", ask: "정해 둔 시작·마감 시각에 맞춰 공개할까요?" };
const ACTS: Record<Status, Act[]> = { draft: [SHOW], scheduled: [OPEN, HIDE], open: [CLOSE, HIDE], closed: [HIDE], hidden: [SHOW] };

export function StatusButtons({ id, status, title }: { id: number; status: Status; title: string }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<AdminResult>({});
  const run = (a: Act) => {
    if (!confirm(`"${title}"\n\n${a.ask}`)) return;
    start(async () => {
      try {
        setState(await setQuestionStatus(id, a.to));
      } catch {
        setState({ error: "잠시 후 다시 시도해 주세요" });
      }
    });
  };
  return (
    <div className="flex flex-none flex-wrap items-center gap-2">
      <Result state={state.error ? state : {}} />
      {ACTS[status].map((a) => (
        <button key={a.to} type="button" className="pk-btn pk-btn-outline !h-11 !px-4" disabled={pending} onClick={() => run(a)}>
          {a.label}
        </button>
      ))}
    </div>
  );
}
