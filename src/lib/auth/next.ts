/** 로그인 뒤 돌아갈 주소. 우리 사이트 안의 경로만 허용한다 (다른 사이트로 보내는 링크 막기) */
export function safeNext(v: unknown, fallback = "/me"): string {
  if (typeof v !== "string" || !v.startsWith("/") || v.length > 300) return fallback;
  try {
    const base = "http://pk.invalid";
    const u = new URL(v, base);
    if (u.origin !== base || /^\/{2}/.test(u.pathname)) return fallback;
    if (/^\/(login|welcome|auth)(\/|$)/.test(u.pathname)) return fallback;
    return u.pathname + u.search;
  } catch {
    return fallback;
  }
}

/** 요청이 들어온 사이트 주소 (Vercel·로컬 공통) */
export function requestOrigin(h: Pick<Headers, "get">): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.|192\.168\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
