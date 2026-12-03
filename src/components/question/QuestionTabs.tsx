"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { fmt } from "@/lib/format";

export function QuestionTabs({ questionId, count }: { questionId: number; count: number }) {
  const path = usePathname();
  const base = `/q/${questionId}`;
  const onTop = path === `${base}/top`;
  return (
    <nav className="flex border-b border-line px-4" aria-label="질문 탭">
      <Link className="pk-tab" href={base} aria-current={onTop ? undefined : "page"} replace scroll={false}>
        답변 <span className="pk-num font-medium text-ink-muted">{fmt(count)}</span>
      </Link>
      <Link className="pk-tab" href={`${base}/top`} aria-current={onTop ? "page" : undefined} replace scroll={false}>
        TOP
      </Link>
    </nav>
  );
}
