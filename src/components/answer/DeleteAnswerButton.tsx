"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAnswer } from "@/app/actions/answer";

export function DeleteAnswerButton({ answerId }: { answerId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="pk-btn pk-btn-ghost pk-btn-sm justify-start"
      disabled={pending}
      onClick={() => {
        if (!confirm("이 답을 삭제할까요? 되돌릴 수 없어요.")) return;
        start(async () => {
          await deleteAnswer(answerId);
          router.refresh();
        });
      }}
    >
      {pending ? "삭제하는 중…" : "삭제"}
    </button>
  );
}
