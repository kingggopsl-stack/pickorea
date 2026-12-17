"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { setAnalyticsContext, track } from "@/lib/analytics";
import { LOGIN_EVENT_COOKIE } from "@/lib/auth/event";

const FIRST_KEY = "pk_first_seen";
const UTM_KEY = "pk_utm_source";

/** 모든 GA 이벤트에 device_id·utm_source·최초 방문 여부를 붙인다 */
export function AnalyticsContext({ deviceId }: { deviceId: string | null }) {
  // 첫 렌더 전에 정해 두어야 화면의 첫 이벤트에도 붙는다
  if (typeof window !== "undefined") setAnalyticsContext({ device_id: deviceId ?? undefined });

  useEffect(() => {
    let first = false;
    try {
      const utm = new URLSearchParams(location.search).get("utm_source");
      if (utm) sessionStorage.setItem(UTM_KEY, utm.slice(0, 40));
      first = !localStorage.getItem(FIRST_KEY);
      if (first) localStorage.setItem(FIRST_KEY, new Date().toISOString());
      // 같은 세션 안에서는 최초 방문 값을 유지한다
      const sess = sessionStorage.getItem("pk_first_session");
      if (sess === null) sessionStorage.setItem("pk_first_session", first ? "1" : "0");
      else first = sess === "1";
      setAnalyticsContext({ utm_source: sessionStorage.getItem(UTM_KEY) ?? "(direct)", first_visit: first });
    } catch {
      setAnalyticsContext({ first_visit: first });
    }
  }, []);

  // 로그인·가입은 서버에서 끝나므로, 서버가 남긴 짧은 쿠키를 다음 화면에서 한 번 보낸다
  const pathname = usePathname();
  useEffect(() => {
    const m = document.cookie.match(new RegExp(`(?:^|; )${LOGIN_EVENT_COOKIE}=(login_done|welcome_done)(?::|%3A)(\\w+)`));
    if (!m) return;
    document.cookie = `${LOGIN_EVENT_COOKIE}=; Max-Age=0; path=/`;
    if (m[1] === "login_done") track("login_done", { provider: m[2] });
    else track("welcome_done", { demo_given: m[2] === "1" });
  }, [pathname]);

  return null;
}
