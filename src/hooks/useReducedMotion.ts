"use client";

import { useEffect, useState } from "react";

/** 기기 설정 '동작 줄이기'. 켜져 있으면 C안의 모든 움직임을 끄고 바로 결과 상태로 (쉬운 길 규칙 4) */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}
