"use client";

import Link from "@/components/ui/Link";
import { usePathname } from "next/navigation";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";

/** Q-02 탭 [답변] [결과]. className 으로 A/C 모양만 바꾼다 */
export function ResultTabs({ questionId, count, tabClass = "pk-tab", navClass = "flex border-b border-line px-4" }: {
  questionId: number;
  count: number;
  tabClass?: string;
  navClass?: string;
}) {
  const path = usePathname();
  const base = `/q/${questionId}`;
  const onResult = path === `${base}/result`;
  return (
    <nav className={navClass} aria-label="질문 탭">
      <Link className={tabClass} href={base} aria-current={onResult ? undefined : "page"} replace scroll={false}>
        {copy.tabs.answers} <span className="pk-num font-medium opacity-70">{fmt(count)}</span>
      </Link>
      <Link className={tabClass} href={`${base}/result`} aria-current={onResult ? "page" : undefined} replace scroll={false}>
        {copy.tabs.result}
      </Link>
    </nav>
  );
}
