"use client";

import { CATEGORIES } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import type { MyAnswer, Question } from "@/lib/data/types";
import { useCompose, useComposeOpen } from "@/hooks/useCompose";
import { Icon } from "@/components/ui/Icon";
import { ItemField } from "./ItemField";

type Props = { question: Question; myAnswer: MyAnswer | null };

/** S3 답 작성 (바텀시트). ?write=1 이면 열린다 */
export function Compose(props: Props) {
  return useComposeOpen() ? <Sheet {...props} /> : null;
}

function Sheet({ question, myAnswer }: Props) {
  const c = useCompose(question, myAnswer);
  return (
    <div className="fixed inset-0 z-40 flex justify-center bg-[rgba(26,26,26,0.45)]" onClick={c.close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          c.submit();
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label="답 작성"
        role="dialog"
        aria-modal="true"
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[calc(100dvh-40px)] w-full max-w-[480px] flex-col gap-4 overflow-y-auto rounded-t-xl bg-card px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-sheet"
      >
        <div className="flex justify-center">
          <span className="h-1 w-10 rounded-pill bg-line" />
        </div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-caption text-ink-muted">
              {CATEGORIES[question.category].name}
              {question.series ? ` · ${question.series.name}` : ""}
            </span>
            <h2 className="text-title">{question.title}</h2>
          </div>
          <button type="button" className="pk-icon-btn -mt-2 -mr-2" aria-label={copy.compose.close} onClick={c.close}>
            <Icon name="close" />
          </button>
        </div>

        <p className="text-body text-ink-muted">{copy.compose.leadMax(c.max)}</p>
        <div className="-mb-1 flex items-center justify-between text-caption !font-bold">
          <span>{copy.compose.itemsLabel}</span>
          <span className="pk-num">
            {c.filled} / {c.max}
          </span>
        </div>

        {c.items.map((v, i) => (
          <ItemField
            key={i}
            questionId={question.id}
            index={i}
            value={v}
            placeholder={question.placeholder ?? undefined}
            invalid={c.error?.field === "items" && (c.filled === 0 ? i === 0 : v.length > LIMITS.itemMax)}
            autoFocus={i === c.items.length - 1 && !v}
            removable={c.items.length > 1}
            onChange={(nv) => c.setItem(i, nv)}
            onRemove={() => c.removeItem(i)}
          />
        ))}
        {c.error?.field === "items" ? (
          <p className="pk-hint is-error -mt-2">{c.error.message}</p>
        ) : (
          <p className="-mt-2 text-caption text-ink-muted">{copy.compose.spacingHint}</p>
        )}

        <div className="grid grid-cols-2 gap-2">
          {c.items.length < c.max && (
            <button type="button" className="pk-btn border border-dashed border-ink-faint bg-transparent !px-3" onClick={c.addItem}>
              <Icon name="plus" size={18} />
              {copy.compose.addItem}
            </button>
          )}
          {!c.noteOpen && (
            <button type="button" className="pk-btn pk-btn-ghost !px-3 !text-ink-muted" onClick={() => c.setNoteOpen(true)}>
              <Icon name="plus" size={18} />
              {copy.compose.addNote}
            </button>
          )}
        </div>

        {c.noteOpen && (
          <div className="pk-field">
            <label htmlFor="pk-note">{copy.compose.addNote}</label>
            <input
              id="pk-note"
              className={`pk-input !text-[15px] ${c.error?.field === "note" ? "is-error" : ""}`}
              value={c.note}
              maxLength={LIMITS.noteMax}
              placeholder={copy.compose.notePlaceholder}
              autoFocus={!c.note}
              onChange={(e) => c.setNote(e.target.value)}
            />
            <p className={`pk-hint ${c.error?.field === "note" ? "is-error" : ""}`}>
              {c.error?.field === "note" ? c.error.message : copy.compose.noteHint(LIMITS.noteMax)}
            </p>
          </div>
        )}

        {c.error && !c.error.field && (
          <p className="pk-hint is-error" role="alert">
            {c.error.message}
          </p>
        )}
        <button type="submit" className="pk-btn pk-btn-primary pk-btn-block mt-auto" disabled={c.pending || c.filled === 0}>
          {c.pending ? copy.compose.submitting : c.isEdit ? copy.compose.submitEdit : copy.compose.submit}
        </button>
        {!c.isEdit && <p className="-mt-2 text-center text-caption text-ink-muted">{copy.compose.nicknameLater}</p>}
      </form>
    </div>
  );
}
