"use client";

import { useEffect } from "react";
import { setAnalyticsContext } from "@/lib/analytics";
import type { Variant } from "@/lib/variant";

const FIRST_KEY = "pk_first_seen";
const UTM_KEY = "pk_utm_source";

/** 모든 GA 이벤트에 variant·device_id·utm_source·최초 방문 여부를 붙인다 */
export function AnalyticsContext({ variant, deviceId }: { variant: Variant; deviceId: string | null }) {
  // 첫 렌더 전에 정해 두어야 화면의 첫 이벤트에도 붙는다
  if (typeof window !== "undefined") setAnalyticsContext({ variant, device_id: deviceId ?? undefined });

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
    const gtag = (window as unknown as { gtag?: (c: string, p: Record<string, unknown>) => void }).gtag;
    gtag?.("set", { user_properties: { variant } });
  }, [variant]);

  return null;
}
