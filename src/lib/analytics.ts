"use client";

/**
 * GA4 이벤트 (handoff §6). NEXT_PUBLIC_GA_ID 가 없으면 아무것도 하지 않는다.
 * 모든 이벤트에 variant(A/C), device_id, utm_source, 최초 방문 여부가 붙는다 (AnalyticsContext 가 정해 둠).
 */
export type EventName =
  // 공통 (v1 + v2)
  | "onboarding_view"
  | "onboarding_dismiss"
  | "question_view"
  | "compose_open"
  | "item_add"
  | "autocomplete_pick"
  | "similar_shown"
  | "similar_accept"
  | "answer_submit"
  | "match_view"
  | "result_tab_view"
  | "answer_card_view"
  | "like"
  | "card_save"
  | "result_card_save"
  | "link_copy"
  | "threads_share"
  | "vault_view"
  | "nickname_set"
  // C안 전용 (조작 어려움 측정)
  | "slide_start"
  | "slide_complete"
  | "slide_abandon"
  | "slide_tap_fallback"
  | "deck_swipe"
  | "deck_next_button"
  | "stub_tear";

type Params = Record<string, string | number | boolean | undefined>;
type Gtag = (cmd: "event" | "set", name: string | Params, params?: Params) => void;

let ctx: Params = {};

/** 레이아웃에서 한 번: 모든 이벤트에 붙일 공통 값 */
export function setAnalyticsContext(next: Params) {
  ctx = { ...ctx, ...next };
}

export function track(name: EventName, params: Params = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  gtag?.("event", name, { ...ctx, ...params });
}
