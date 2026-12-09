export type GnbTab = "home" | "browse" | "results" | "ask" | "me";

/** 하단 메뉴를 띄우는 화면 (탭 화면만). 질문 상세·답 상세·정책·/about 에서는 숨긴다 */
export function gnbTabFor(pathname: string): GnbTab | null {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/c/") || pathname.startsWith("/t/")) return "browse";
  if (pathname === "/results") return "results";
  if (pathname === "/ask") return "ask";
  if (pathname === "/me" || pathname === "/me/settings") return "me";
  return null;
}
