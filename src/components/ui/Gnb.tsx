"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
import { useNewResults } from "@/hooks/useNewResults";
import { Icon, type IconName } from "./Icon";

export type GnbTab = "home" | "browse" | "results" | "ask" | "me";

const TABS: { id: GnbTab; href: string; icon: IconName }[] = [
  { id: "home", href: "/", icon: "home" },
  { id: "browse", href: "/c/all", icon: "grid" },
  { id: "results", href: "/results", icon: "trophy" },
  { id: "ask", href: "/ask", icon: "ask" },
  { id: "me", href: "/me", icon: "user" },
];

/** 하단 메뉴를 띄우는 화면 (탭 화면만). 질문 상세·답 상세·정책·/about 에서는 숨긴다 */
export function gnbTabFor(pathname: string): GnbTab | null {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/c/") || pathname.startsWith("/t/")) return "browse";
  if (pathname === "/results") return "results";
  if (pathname === "/ask") return "ask";
  if (pathname === "/me" || pathname === "/me/settings") return "me";
  return null;
}

/** N-01 하단 메뉴 B안: 홈 · 둘러보기 · 결과 · 질문하기 · 내 페이지. 질문하기도 다른 탭과 똑같이 그린다 */
export function Gnb() {
  const pathname = usePathname();
  const current = gnbTabFor(pathname);
  const newCount = useNewResults(current != null);
  if (!current) return null;
  return (
    <>
      {/* 본문 맨 아래가 바에 가리지 않게 바 높이만큼 비워 둔다 */}
      <div className="pk-gnb-space" aria-hidden="true" />
      <nav aria-label={copy.gnb.label} className="pk-gnb">
        {TABS.map((t) => {
          const on = t.id === current;
          return (
            <Link
              key={t.id}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className="pk-gnb-tab"
              data-tab={t.id}
              onClick={() => track("gnb_click", { tab: t.id })}
            >
              <span className="relative">
                <Icon name={t.icon} size={22} strokeWidth={on ? 2.2 : 1.75} />
                {t.id === "results" && newCount > 0 && (
                  <i className="pk-gnb-dot" role="img" aria-label={copy.gnb.newResult} />
                )}
              </span>
              {copy.gnb.tabs[t.id]}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
