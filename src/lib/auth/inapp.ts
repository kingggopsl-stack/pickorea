/**
 * 앱 안의 브라우저 알아보기. 구글은 앱 안의 브라우저에서 로그인을 막는다 (disallowed_useragent).
 */
export type InApp = { app: "threads" | "instagram" | "facebook" | "kakaotalk" | "naver" | "line" | "other"; os: "android" | "ios" | "other" };

const APPS: [RegExp, InApp["app"]][] = [
  [/Barcelona/i, "threads"],
  [/Instagram/i, "instagram"],
  [/FBAN|FBAV|FB_IAB/i, "facebook"],
  [/KAKAOTALK/i, "kakaotalk"],
  [/NAVER\(inapp/i, "naver"],
  [/\bLine\//i, "line"],
  [/; wv\)/i, "other"],
];

export function inAppBrowser(ua: string | null | undefined): InApp | null {
  if (!ua) return null;
  const hit = APPS.find(([re]) => re.test(ua));
  if (!hit) return null;
  return { app: hit[1], os: /Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) ? "ios" : "other" };
}

/** 외부 브라우저로 여는 주소. 열 방법이 없으면(iOS 대부분) null → 링크 복사로 안내한다 */
export function externalOpenUrl(where: InApp, url: string): string | null {
  if (where.app === "kakaotalk") return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  if (where.os !== "android") return null;
  const u = new URL(url);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
}
