"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { submitAnswer } from "@/app/actions/answer";
import { CATEGORIES } from "@/lib/categories";
import { LIMITS } from "@/lib/validation";
import { maxLabel } from "@/lib/format";
import { track } from "@/lib/analytics";
import type { MyAnswer, Question } from "@/lib/data/types";
import { Icon } from "@/components/ui/Icon";
import { ItemInput } from "./ItemInput";

type Props = {
  question: Question;
  myAnswer: MyAnswer | null;
  savedNickname: string | null;
};

/** S3 답 작성 (바텀시트). 주소에 ?write=1 이 있으면 열린다 */
export function ComposeSheet(props: Props) {
  const params = useSearchParams();
  if (params.get("write") !== "1") return null;
  return <Sheet {...props} />;
}

function Sheet({ question, myAnswer, savedNickname }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const max = question.max_items;
  const initial = myAnswer?.items.map((i) => i.raw_text) ?? [];
  const [items, setItems] = useState<string[]>(() => {
    const base = [...initial];
    while (base.length < Math.min(3, max)) base.push("");
    return base;
  });
  const [note, setNote] = useState(myAnswer?.note ?? "");
  const [nickname, setNickname] = useState(myAnswer?.nickname ?? savedNickname ?? "");
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const sheetRef = useRef<HTMLFormElement>(null);

  const close = () => router.replace(pathname, { scroll: false });

  useEffect(() => {
    track("compose_open", { question_id: question.id, edit: !!myAnswer });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const filled = items.filter((v) => v.trim()).length;

  function setItem(i: number, v: string) {
    setItems((xs) => xs.map((x, j) => (j === i ? v : x)));
    if (error?.field === "items") setError(null);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await submitAnswer({ questionId: question.id, items, note, nickname });
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      track("answer_submit", { question_id: question.id, items: filled, edit: res.isEdit });
      router.push(`/q/${question.id}/done${res.isEdit ? "?edited=1" : ""}`);
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-center bg-[rgba(26,26,26,0.45)]" onClick={close}>
      <form
        ref={sheetRef}
        onSubmit={onSubmit}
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
              {CATEGORIES[question.category].name} · {maxLabel(max, question.item_noun)}
            </span>
            <h2 className="text-title">{question.title}</h2>
          </div>
          <button type="button" className="pk-icon-btn -mt-2 -mr-2" aria-label="닫기" onClick={close}>
            <Icon name="close" />
          </button>
        </div>

        {items.map((v, i) => (
          <ItemInput
            key={i}
            questionId={question.id}
            index={i}
            value={v}
            placeholder={question.placeholder ?? undefined}
            invalid={error?.field === "items" && (filled === 0 ? i === 0 : v.length > LIMITS.itemMax)}
            autoFocus={i === initial.length && i === 0}
            onChange={(nv) => setItem(i, nv)}
          />
        ))}
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="pk-btn pk-btn-outline pk-btn-sm"
            disabled={items.length >= max}
            onClick={() => setItems((xs) => [...xs, ""])}
          >
            <Icon name="plus" size={18} />
            추가
          </button>
          <span className="pk-num text-caption text-ink-muted">
            {filled} / {max}
          </span>
        </div>
        {error?.field === "items" && <p className="pk-hint is-error -mt-2">{error.message}</p>}

        <div className="pk-field">
          <label htmlFor="pk-note">한마디 (선택)</label>
          <input
            id="pk-note"
            className={`pk-input !text-[15px] ${error?.field === "note" ? "is-error" : ""}`}
            value={note}
            maxLength={LIMITS.noteMax}
            placeholder="이 리스트에 붙일 한 줄"
            onChange={(e) => setNote(e.target.value)}
          />
          <p className={`pk-hint ${error?.field === "note" ? "is-error" : ""}`}>
            {error?.field === "note" ? error.message : `${LIMITS.noteMax}자까지`}
          </p>
        </div>
        <div className="pk-field">
          <label htmlFor="pk-nick">닉네임</label>
          <input
            id="pk-nick"
            className={`pk-input ${error?.field === "nickname" ? "is-error" : ""}`}
            value={nickname}
            maxLength={LIMITS.nickMax}
            autoComplete="nickname"
            onChange={(e) => setNickname(e.target.value)}
          />
          <p className={`pk-hint ${error?.field === "nickname" ? "is-error" : ""}`}>
            {error?.field === "nickname" ? error.message : "2~12자 · 처음 한 번만 정해요"}
          </p>
        </div>

        {error && !error.field && (
          <p className="pk-hint is-error" role="alert">
            {error.message}
          </p>
        )}
        <button type="submit" className="pk-btn pk-btn-primary pk-btn-block mt-auto" disabled={pending}>
          {pending ? "등록하는 중…" : myAnswer ? "수정하기" : "등록하기"}
        </button>
      </form>
    </div>
  );
}
