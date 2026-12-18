"use client";

import Link from "@/components/ui/Link";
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
  { id: "pick", href: "/pick", icon: "star" },
  { id: "me", href: "/me", icon: "user" },
];

/** 하단 탭 (v3): 홈 · 둘러보기 · 코리아픽 · 내 페이지. 빨간 점은 내가 답한 질문의 새 결과라 내 페이지에 붙는다 */
export function Gnb() {
  const pathname = usePathname();
  const current = gnbTabFor(pathname);
  const newCount = useNewResults(current != null);
  // 소메뉴: 다른 탭에 갔다 돌아오면 그 탭의 마지막 칩·정렬로 (세션 동안)
  const [recalled, setRecalled] = useState<Partial<Record<GnbTab, string>>>({});
  useEffect(() => {
    setRecalled({
      browse: recalledSubnav("browse") ?? undefined,
      pick: recalledSubnav("pick") ?? undefined,
      me: recalledSubnav("me") ?? undefined,
    });
  }, [pathname]);
  if (!current) return null;
  return (
    <>
      {/* 본문 맨 아래가 바에 가리지 않게 바 높이만큼 비워 둔다 */}
      <div className="pk-gnb-space" aria-hidden="true" />
      <nav aria-label={copy.gnb.label} className="pk-gnb">
        <div className="pk-gnb-row">
          {TABS.map((t) => {
            const on = t.id === current;
            return (
              <Link
                key={t.id}
                href={recalled[t.id] ?? t.href}
                aria-current={on ? "page" : undefined}
                className="pk-gnb-tab"
                data-tab={t.id}
                onClick={() => track("tab_click", { tab: t.id })}
              >
                <span className="relative">
                  <Icon name={t.icon} size={24} filled={on} />
                  {t.id === "me" && newCount > 0 && <i className="pk-gnb-dot" role="img" aria-label={copy.gnb.newResult} />}
                </span>
                {copy.gnb.tabs[t.id]}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
