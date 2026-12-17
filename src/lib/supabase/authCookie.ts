/** 로그인 세션 쿠키. 브라우저 코드에서 Supabase 를 부르지 않으므로 httpOnly 로 둔다 (proxy.ts 와 서버가 함께 쓴다) */
const NAME = "pk_auth";

export const AUTH_COOKIE = {
  name: NAME,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/** 세션 쿠키인지. 길면 pk_auth.0, pk_auth.1 로 나뉜다 (pk_auth-code-verifier 는 로그인 도중의 값이라 아니다) */
export function isSessionCookie(name: string): boolean {
  return name === NAME || name.startsWith(`${NAME}.`);
}
