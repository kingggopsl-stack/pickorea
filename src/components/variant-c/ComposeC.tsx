"use client";

import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import type { MyAnswer, Question } from "@/lib/data/types";
import { useCompose, useComposeOpen } from "@/hooks/useCompose";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Icon } from "@/components/ui/Icon";
import { Perf } from "./Ticket";
import { ItemLineC } from "./ItemLineC";
import { SlideButton } from "./SlideButton";

type Props = { question: Question; myAnswer: MyAnswer | null };

/** S3 답 작성 (C안): 큰 티켓 하나에 질문 → 절취선 → 항목 줄 → [+ 항목 추가] → 밀어서 등록하기 → "발권 완료" */
export function ComposeC(props: Props) {
  return useComposeOpen() ? <Sheet {...props} /> : null;
}

function Sheet({ question, myAnswer }: Props) {
  const c = useCompose(question, myAnswer);
  const reduced = useReducedMotion();
  return (
    <div className="c-root fixed inset-0 z-40 overflow-y-auto !min-h-0" role="dialog" aria-modal="true" aria-label="답 작성">
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col gap-4 px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="flex justify-end">
          <button type="button" className="c-icon-btn" aria-label={copy.compose.close} onClick={c.close}>
            <Icon name="close" />
          </button>
        </div>
        <form
          className="c-ticket pb-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (c.filled > 0) c.submit();
          }}
        >
          <h2 className="c-q px-[22px] pt-6">{question.title}</h2>
          <p className="c-muted px-[22px] pt-1 text-[14px] font-bold">
            {copy.compose.leadMax(c.max)} · <span className="c-num !tracking-normal">{c.filled}/{c.max}</span>
          </p>
          <Perf />
          <div className="flex flex-col gap-3 px-[22px]">
            {c.items.map((v, i) => (
              <ItemLineC
                key={i}
                questionId={question.id}
                index={i}
                value={v}
                placeholder={i === 0 ? (question.placeholder ?? undefined) : undefined}
                invalid={c.error?.field === "items" && (c.filled === 0 ? i === 0 : v.length > LIMITS.itemMax)}
                autoFocus={i === c.items.length - 1 && !v}
                removable={c.items.length > 1}
                onChange={(nv) => c.setItem(i, nv)}
                onRemove={() => c.removeItem(i)}
              />
            ))}
            {c.error?.field === "items" && <p className="text-[13px] font-bold text-[#C8281C]">{c.error.message}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {c.items.length < c.max && (
                <button type="button" className="c-btn c-btn-line !h-11 !text-[14px]" onClick={c.addItem}>
                  + {copy.compose.addItem}
                </button>
              )}
              {!c.noteOpen && (
                <button type="button" className="c-btn c-btn-line !h-11 !text-[14px]" onClick={() => c.setNoteOpen(true)}>
                  + {copy.compose.addNote}
                </button>
              )}
            </div>
            {c.noteOpen && (
              <div className="flex flex-col gap-1">
                <label htmlFor="c-note" className="c-label c-muted">
                  {copy.compose.addNote}
                </label>
                <input
                  id="c-note"
                  className={`c-line-input !text-[15px] ${c.error?.field === "note" ? "is-error" : ""}`}
                  value={c.note}
                  maxLength={LIMITS.noteMax}
                  placeholder={copy.compose.notePlaceholder}
                  onChange={(e) => c.setNote(e.target.value)}
                />
                <p className={`text-[13px] font-semibold ${c.error?.field === "note" ? "text-[#C8281C]" : "c-muted"}`}>
                  {c.error?.field === "note" ? c.error.message : copy.compose.noteHint(LIMITS.noteMax)}
                </p>
              </div>
            )}
            {c.error && !c.error.field && (
              <p className="text-[13px] font-bold text-[#C8281C]" role="alert">
                {c.error.message}
              </p>
            )}
          </div>
          {/* Enter 로 제출할 수 있게 (보이지 않음) */}
          <button type="submit" className="sr-only" tabIndex={-1}>
            {copy.compose.submit}
          </button>
        </form>
        <SlideButton
          name="compose"
          label={c.isEdit ? copy.compose.submitEdit : copy.compose.slideSubmit}
          doneLabel={copy.compose.issued}
          disabled={c.filled === 0}
          resetSignal={c.error}
          onComplete={() => c.submit(() => new Promise((r) => setTimeout(r, reduced ? 0 : 600)))}
        />
        {!c.isEdit && <p className="c-on-blue-muted text-center text-[13px] font-bold">{copy.compose.nicknameLater}</p>}
      </div>
    </div>
  );
}
