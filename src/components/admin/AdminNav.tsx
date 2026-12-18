"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  ["/admin", "오늘"],
  ["/admin/questions", "질문 관리"],
  ["/admin/editor-picks", "에디터 픽"],
  ["/admin/picks", "코리아픽"],
  ["/admin/merges", "답변 항목 정리"],
  ["/admin/reports", "신고"],
] as const;
const LATER = ["주제 · 시리즈"];

/** 왼쪽 메뉴 (좁은 화면에서는 위쪽 가로 줄) */
export function AdminNav() {
  const path = usePathname();
  return (
    <aside className="bg-ink text-on-ink lg:sticky lg:top-0 lg:h-dvh lg:w-[220px] lg:flex-none">
      <Link href="/" className="flex items-baseline gap-2 px-5 pt-5 pb-3 lg:pt-8 lg:pb-6">
        <span className="text-title-lg !font-extrabold">
          pickorea<span style={{ color: "var(--pick-on-ink)" }}>.</span>
        </span>
        <span className="text-caption opacity-70">관리자</span>
      </Link>
      <nav aria-label="관리자 메뉴" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
        {MENU.map(([href, label]) => {
          const on = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex h-11 flex-none items-center rounded-md px-4 text-label ${on ? "bg-card text-ink" : ""}`}>
              {label}
            </Link>
          );
        })}
        {LATER.map((label) => (
          <span key={label} className="hidden h-11 items-center justify-between rounded-md px-4 text-label opacity-60 lg:flex">
            {label}
            <span className="text-micro">준비 중</span>
          </span>
        ))}
      </nav>
    </aside>
  );
}
