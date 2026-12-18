"use client";

import Link from "@/components/ui/Link";
import { useEffect, useRef } from "react";
import { copy } from "@/lib/copy";
import { DeleteAnswerButton } from "./DeleteAnswerButton";

/** 보관함 리스트 카드의 ··· 메뉴: [수정](진행 중일 때만) [삭제]. 바깥을 누르면 닫힌다 */
export function ListMenu({ answerId, editHref }: { answerId: string; editHref: string | null }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <details ref={ref} className="relative">
      <summary
        className="-my-3 -mr-3 inline-flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-pill text-ink-muted [&::-webkit-details-marker]:hidden"
        aria-label={`더보기: ${copy.vault.edit}, ${copy.vault.delete}`}
      >
        ···
      </summary>
      <div className="absolute top-9 right-0 z-10 flex min-w-28 flex-col rounded-md border border-line bg-card p-1 shadow-menu">
        {editHref && (
          <Link className="pk-btn pk-btn-ghost pk-btn-sm justify-start" href={editHref}>
            {copy.vault.edit}
          </Link>
        )}
        <DeleteAnswerButton answerId={answerId} />
      </div>
    </details>
  );
}
