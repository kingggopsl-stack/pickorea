"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
import { useNewResults } from "@/hooks/useNewResults";
import { gnbTabFor, type GnbTab } from "@/lib/gnb";
import { recalledSubnav } from "@/lib/subnav";
import { Icon, type IconName } from "./Icon";

const TABS: { id: GnbTab; href: string; icon: IconName }[] = [
  { id: "home", href: "/", icon: "home" },
  { id: "browse", href: "/c/all", icon: "grid" },
  { id: "results", href: "/results", icon: "trophy" },
  { id: "ask", href: "/ask", icon: "ask" },
  { id: "me", href: "/me", icon: "user" },
];

/** N-01 하단 메뉴 B안: 홈 · 둘러보기 · 결과 · 질문하기 · 내 페이지. 질문하기도 다른 탭과 똑같이 그린다 */
export function Gnb() {
  const pathname = usePathname();
  const current = gnbTabFor(pathname);
  const newCount = useNewResults(current != null);
  // v2.4 소메뉴: 다른 탭에 갔다 돌아오면 그 탭의 마지막 칩·정렬로 (세션 동안)
  const [recalled, setRecalled] = useState<Partial<Record<GnbTab, string>>>({});
  useEffect(() => {
    setRecalled({
      browse: recalledSubnav("browse") ?? undefined,
      results: recalledSubnav("results") ?? undefined,
      me: recalledSubnav("me") ?? undefined,
    });
  }, [pathname]);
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
              href={recalled[t.id] ?? t.href}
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
