"use client";

import { useRouter } from "next/navigation";
import { copy } from "@/lib/copy";
import { useComposeOpen } from "@/hooks/useCompose";
import { SlideButton } from "./SlideButton";

/** 질문 상세 하단: 밀어서 답하기 (탭해도 됨). 작성 시트가 열려 있으면 숨긴다 */
export function QuestionCta({ questionId, hasAnswer }: { questionId: number; hasAnswer: boolean }) {
  const router = useRouter();
  const composing = useComposeOpen();
  if (composing) return null;
  return (
    <SlideButton
      name="question"
      label={hasAnswer ? copy.detail.edit : copy.c.slideAnswer}
      onComplete={() => router.replace(`/q/${questionId}?write=1`, { scroll: false })}
    />
  );
}
