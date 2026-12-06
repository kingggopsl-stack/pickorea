"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { submitAnswer } from "@/app/actions/answer";
import { track } from "@/lib/analytics";
import type { MyAnswer, Question } from "@/lib/data/types";

/** S3 답 작성 시트가 열려 있는지 (?write=1) */
export function useComposeOpen() {
  return useSearchParams().get("write") === "1";
}

/**
 * A-01 답 작성 상태 (A·C 공통). 입력칸 1개로 시작, [+ 항목 추가]로 최대치까지, 1개만 있어도 등록.
 * 한마디는 접힌 상태로 시작. 닉네임 입력 없음.
 */
export function useCompose(question: Question, myAnswer: MyAnswer | null) {
  const router = useRouter();
  const pathname = usePathname();
  const max = question.max_items;
  const [items, setItems] = useState<string[]>(() => {
    const base = myAnswer?.items.map((i) => i.raw_text) ?? [];
    return base.length > 0 ? base : [""];
  });
  const [note, setNote] = useState(myAnswer?.note ?? "");
  const [noteOpen, setNoteOpen] = useState(!!myAnswer?.note);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filled = items.filter((v) => v.trim()).length;

  function setItem(i: number, v: string) {
    setItems((xs) => xs.map((x, j) => (j === i ? v : x)));
    if (error?.field === "items") setError(null);
  }

  function addItem() {
    if (items.length >= max) return;
    setItems((xs) => [...xs, ""]);
    track("item_add", { question_id: question.id, count: items.length + 1 });
  }

  function removeItem(i: number) {
    setItems((xs) => (xs.length <= 1 ? [""] : xs.filter((_, j) => j !== i)));
  }

  /** 등록. 성공하면 onSuccess(애니메이션 등)를 기다린 뒤 취향 비교 화면으로 */
  function submit(onSuccess?: () => Promise<void> | void) {
    setError(null);
    start(async () => {
      const res = await submitAnswer({ questionId: question.id, items, note: noteOpen ? note : "" });
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      setDone(true);
      track("answer_submit", { question_id: question.id, items: filled, edit: res.isEdit });
      await onSuccess?.();
      router.push(`/q/${question.id}/done${res.isEdit ? "?edited=1" : ""}`);
    });
  }

  return {
    max,
    items,
    setItem,
    addItem,
    removeItem,
    filled,
    note,
    setNote,
    noteOpen,
    setNoteOpen,
    error,
    pending,
    done,
    submit,
    close,
    isEdit: !!myAnswer,
  };
}
