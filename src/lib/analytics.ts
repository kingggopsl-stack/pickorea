"use client";

/** GA4 이벤트 9개 (spec §7). NEXT_PUBLIC_GA_ID 가 없으면 아무것도 하지 않는다. */
export type EventName =
  | "question_view"
  | "compose_open"
  | "answer_submit"
  | "autocomplete_pick"
  | "top_tab_view"
  | "answer_card_view"
  | "like"
  | "card_save"
  | "link_copy"
  | "threads_share";

type Gtag = (cmd: "event", name: string, params?: Record<string, unknown>) => void;

export function track(name: EventName, params: Record<string, string | number | boolean | undefined> = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  gtag?.("event", name, params);
}
