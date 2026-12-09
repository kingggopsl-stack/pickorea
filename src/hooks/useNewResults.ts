"use client";

import { useEffect, useState } from "react";
import { READY_CACHE_KEY, SEEN_EVENT, readSeen, unseenIds } from "@/lib/resultsSeen";

const CACHE_MS = 5 * 60_000;

async function readyIds(): Promise<number[]> {
  try {
    const c = JSON.parse(sessionStorage.getItem(READY_CACHE_KEY) ?? "null");
    if (c && Date.now() - c.at < CACHE_MS && Array.isArray(c.ids)) return c.ids;
  } catch {}
  const res = await fetch("/api/me/results", { cache: "no-store" });
  if (!res.ok) return [];
  const { ids } = (await res.json()) as { ids: number[] };
  try {
    sessionStorage.setItem(READY_CACHE_KEY, JSON.stringify({ at: Date.now(), ids }));
  } catch {}
  return ids;
}

/** 하단 메뉴 결과 탭의 새 결과 수. 메뉴가 보일 때만 읽는다 (세션당 5분 캐시) */
export function useNewResults(active: boolean): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const update = () =>
      readyIds()
        .then((ids) => alive && setCount(unseenIds(ids, readSeen()).length))
        .catch(() => {});
    update();
    window.addEventListener(SEEN_EVENT, update);
    return () => {
      alive = false;
      window.removeEventListener(SEEN_EVENT, update);
    };
  }, [active]);
  return count;
}
