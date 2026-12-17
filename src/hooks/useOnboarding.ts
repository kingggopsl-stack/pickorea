"use client";

import { useCallback, useEffect, useState } from "react";
import { track } from "@/lib/analytics";

const KEY = "pk_onboard_v2";
const TIP_KEY = "pk_help_tip_v23";

/**
 * O-10 첫 방문 안내 (v2.2 팝업): 첫 방문 때만 자동으로 뜬다 (로컬 저장소).
 * 닫으면 ? 버튼 옆 말풍선을 한 번 보여 주고, ?를 누르면 같은 팝업을 다시 연다 (v3).
 */
export function useOnboarding() {
  const [show, setShow] = useState(false);
  const [tip, setTip] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) {
        setShow(true);
        track("onboarding_view", { where: "home" });
      }
    } catch {
      /* 저장소를 못 쓰면 안내를 띄우지 않는다 */
    }
  }, []);
  const dismiss = useCallback((how: "close" | "cta" = "close") => {
    setShow(false);
    let first = false;
    try {
      localStorage.setItem(KEY, new Date().toISOString());
      first = !localStorage.getItem(TIP_KEY);
      localStorage.setItem(TIP_KEY, "1");
    } catch {}
    track(how === "cta" ? "onboarding_cta" : "onboarding_dismiss", { where: "home", how });
    if (first && how === "close") {
      setTip(true);
      setTimeout(() => setTip(false), 4000);
    }
  }, []);
  const open = useCallback(() => {
    setTip(false);
    setShow(true);
    track("help_open", {});
  }, []);
  return { show, tip, dismiss, open };
}
