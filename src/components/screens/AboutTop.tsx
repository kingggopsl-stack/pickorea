"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
import { Icon } from "@/components/ui/Icon";

const SOURCES = ["home_footer", "help_sheet", "settings"] as const;

/** 소개 페이지에서 앱 안에서 왔는지 (?from= 이 있었거나, 같은 사이트에서 넘어옴) */
export function aboutSource(from: string | null): (typeof SOURCES)[number] | "direct" {
  return (SOURCES as readonly string[]).includes(from ?? "") ? (from as (typeof SOURCES)[number]) : "direct";
}

/**
 * /about 위 왼쪽 뒤로 버튼 + about_view 이벤트.
 * 앱 안 진입 3곳은 ?from= 을 붙여 들어온다. 이벤트를 보낸 뒤 주소에서 from 을 지운다.
 * 뒤로: 앱 안에서 왔으면 이전 화면, 외부 링크로 바로 왔으면 홈.
 */
export function AboutTop() {
  const router = useRouter();
  const inApp = useRef(false);
  const seen = useRef(false);
  useEffect(() => {
    // 개발 모드(StrictMode)에서 두 번 돌아도 한 번만: 두 번째에는 from 이 이미 지워져 있다
    if (seen.current) return;
    seen.current = true;
    const url = new URL(window.location.href);
    const source = aboutSource(url.searchParams.get("from"));
    inApp.current = source !== "direct" || (document.referrer !== "" && new URL(document.referrer).origin === url.origin);
    track("about_view", { source });
    if (url.searchParams.has("from")) {
      url.searchParams.delete("from");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);

  return (
    <div className="fixed top-0 left-0 z-30 pt-[env(safe-area-inset-top)] pl-2">
      <button
        type="button"
        className="pk-icon-btn mt-2 bg-card/80 shadow-menu backdrop-blur"
        aria-label={copy.about.back}
        onClick={() => (inApp.current && window.history.length > 1 ? router.back() : router.push("/"))}
      >
        <Icon name="back" />
      </button>
    </div>
  );
}
