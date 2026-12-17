export type GnbTab = "home" | "browse" | "pick" | "me";

/** 하단 탭을 띄우는 화면 (탭 화면만). 질문·답·코리아픽 상세, 정책, /about, /login, /admin 에서는 숨긴다 */
export function gnbTabFor(pathname: string): GnbTab | null {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/c/") || pathname.startsWith("/t/")) return "browse";
  if (pathname === "/pick") return "pick";
  if (pathname === "/me" || pathname === "/me/settings") return "me";
  return null;
}
