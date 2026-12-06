/**
 * A/B 베타 화면 배정 (handoff §3). proxy(edge/node)와 서버 컴포넌트가 함께 쓴다 — server-only 아님.
 * A = 1안(익숙한 정적 카드), C = 3안(티켓 플레이트·밀어서 발권). 기능·문구·DB는 하나, 화면만 두 벌.
 */
export type Variant = "A" | "C";

export const VARIANT_COOKIE = "pk_variant";
export const VARIANT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1년
export const VARIANT_QUERY = "v";

export function parseVariant(v: string | null | undefined): Variant | null {
  const s = v?.trim().toUpperCase();
  return s === "A" || s === "C" ? s : null;
}

/** NEXT_PUBLIC_AB_MODE = split(기본) | A | C. 테스트가 끝나면 한쪽으로 고정 */
export function forcedVariant(): Variant | null {
  return parseVariant(process.env.NEXT_PUBLIC_AB_MODE);
}

/** 50:50 무작위 */
export function randomVariant(): Variant {
  const b = new Uint8Array(1);
  crypto.getRandomValues(b);
  return b[0] < 128 ? "A" : "C";
}

/**
 * 이번 요청에 보여 줄 화면. 우선순위: 환경변수 고정 > 주소의 ?v= > 쿠키 > 새로 배정.
 * `store` 는 쿠키에 새로 써야 할 값 (없으면 쓰지 않음).
 */
export function decideVariant(query: string | null, cookie: string | null | undefined): { variant: Variant; store: Variant | null } {
  const forced = forcedVariant();
  const fromQuery = parseVariant(query);
  const fromCookie = parseVariant(cookie);
  if (fromQuery && fromQuery !== fromCookie) return { variant: forced ?? fromQuery, store: fromQuery };
  if (fromCookie) return { variant: forced ?? fromCookie, store: null };
  const assigned = randomVariant();
  return { variant: forced ?? assigned, store: assigned };
}
