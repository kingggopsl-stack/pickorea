"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";

const KEY = "pk_onboard_v2";

/** O-10 첫 방문 안내: 닫으면 다시 안 나온다 (로컬 저장소) */
export function useOnboarding(where: "home" | "question") {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) {
        setShow(true);
        track("onboarding_view", { where });
      }
    } catch {
      /* 저장소를 못 쓰면 안내를 띄우지 않는다 */
    }
  }, [where]);
  const dismiss = (how: "close" | "cta" = "close") => {
    setShow(false);
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {}
    track("onboarding_dismiss", { where, how });
  };
  return { show, dismiss };
}
