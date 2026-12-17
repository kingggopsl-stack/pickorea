import "server-only";
import { cookies } from "next/headers";
import { LOGIN_EVENT_COOKIE } from "./event";
import { safeNext } from "./next";

/** 로그인하러 나갔다 오는 동안 기억할 값: 방법과 돌아갈 주소 */
export const LOGIN_COOKIE = "pk_login";

export async function readLoginState(): Promise<{ provider: "kakao" | "google" | null; next: string }> {
  try {
    const v = JSON.parse((await cookies()).get(LOGIN_COOKIE)?.value ?? "{}") as { provider?: unknown; next?: unknown };
    return { provider: v.provider === "kakao" || v.provider === "google" ? v.provider : null, next: safeNext(v.next) };
  } catch {
    return { provider: null, next: "/me" };
  }
}

/** 서버에서 끝난 일을 다음 화면이 GA 로 보내게 1분짜리 쿠키로 넘긴다 (개인정보 없음) */
export async function setLoginEvent(name: "login_done" | "welcome_done", value: string): Promise<void> {
  (await cookies()).set(LOGIN_EVENT_COOKIE, `${name}:${value}`, { sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60, path: "/" });
}
