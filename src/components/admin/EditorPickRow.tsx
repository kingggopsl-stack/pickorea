"use client";

import { useState, useTransition } from "react";
import { saveEditorPick, type AdminResult } from "@/app/actions/admin";
import { CARD, INPUT, Result } from "./ui";

type Props = { id: number; title: string; sub?: string; max: number; items: string[]; note: string; hint: string | null; open?: boolean };

/** 질문 하나의 에디터 픽 입력. 모두 비우고 저장하면 지워진다 */
export function EditorPickRow({ id, title, sub, max, items, note, hint, open = false }: Props) {
  const [show, setShow] = useState(open);
  const [cells, setCells] = useState(() => Array.from({ length: Math.max(max, items.length) }, (_, i) => items[i] ?? ""));
  const [memo, setMemo] = useState(note);
  const [state, setState] = useState<AdminResult>({});
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      try {
        setState(await saveEditorPick(id, cells, memo));
      } catch {
        setState({ error: "잠시 후 다시 시도해 주세요" });
      }
    });
  return (
    <section className={`${CARD} p-4`} aria-label={title}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-title">{title}</h2>
          {sub && <p className="pk-num text-caption text-ink-muted">{sub}</p>}
          {!show && <p className="mt-1 text-body text-ink-muted">{items.length ? items.join(" · ") : "아직 없어요"}</p>}
        </div>
        {!open && (
          <button type="button" className="pk-btn pk-btn-outline !h-11 !px-4" aria-expanded={show} onClick={() => setShow(!show)}>
            {show ? "접기" : items.length ? "고치기" : "입력"}
          </button>
        )}
      </div>
      {show && (
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {cells.map((c, i) => (
              <input
                key={i}
                aria-label={`항목 ${i + 1}`}
                className={INPUT}
                value={c}
                maxLength={40}
                placeholder={(i === 0 && hint) || `항목 ${i + 1}`}
                onChange={(e) => setCells(cells.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ))}
          </div>
          <input aria-label="한마디" className={INPUT} value={memo} maxLength={60} placeholder="한마디 (선택)" onChange={(e) => setMemo(e.target.value)} />
          <div className="flex flex-wrap items-center justify-end gap-3">
            <p className="flex-1 text-caption text-ink-muted">순위와 답변 수에는 세지 않아요. 항목을 모두 비우고 저장하면 지워져요</p>
            {!pending && <Result state={state} />}
            <button type="submit" className="pk-btn pk-btn-outline !h-11" disabled={pending}>
              에디터 픽 저장
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
