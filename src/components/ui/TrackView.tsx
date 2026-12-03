"use client";

import { useEffect } from "react";
import { track, type EventName } from "@/lib/analytics";

/** 화면이 보일 때 GA 이벤트 1번 */
export function TrackView({ event, params }: { event: EventName; params?: Record<string, string | number | boolean> }) {
  const key = JSON.stringify(params ?? {});
  useEffect(() => {
    track(event, params);
  }, [event, key]);
  return null;
}
