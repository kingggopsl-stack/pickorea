import { describe, expect, it } from "vitest";
import { isAdminUser } from "@/lib/auth/admin";
import { externalOpenUrl, inAppBrowser } from "@/lib/auth/inapp";
import { requestOrigin, safeNext } from "@/lib/auth/next";
import { memberInfoSchema, signupSchema } from "@/lib/auth/profile";
import { isSessionCookie } from "@/lib/supabase/authCookie";

describe("로그인 뒤 돌아갈 주소", () => {
  it.each([
    ["/q/12?write=1", "/q/12?write=1"],
    ["/me", "/me"],
    ["https://evil.example/x", "/me"],
    ["//evil.example", "/me"],
    ["/\\evil.example", "/me"],
    ["/\t/evil.example", "/me"],
    ["/..//evil.example", "/me"],
    ["javascript:alert(1)", "/me"],
    ["/login?next=/me", "/me"],
    ["/auth/callback", "/me"],
    ["/welcome", "/me"],
    [null, "/me"],
  ])("%s → %s", (v, want) => expect(safeNext(v)).toBe(want));

  it("사이트 주소는 요청에서 정한다", () => {
    expect(requestOrigin(new Headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    expect(requestOrigin(new Headers({ host: "x", "x-forwarded-host": "dev.fly.or.kr", "x-forwarded-proto": "https" }))).toBe("https://dev.fly.or.kr");
  });
});

describe("관리자 확인", () => {
  const google = (email: string, verified = true) => ({ identities: [{ provider: "google", identity_data: { email, email_verified: verified } }] }) as never;
  const list = "Admin@Example.com, second@example.com";
  it("목록에 있는 구글 계정만", () => {
    expect(isAdminUser(google("admin@example.com"), list)).toBe(true);
    expect(isAdminUser(google("other@example.com"), list)).toBe(false);
    expect(isAdminUser(google("admin@example.com", false), list)).toBe(false);
  });
  it("다른 로그인 방법이나 빈 목록은 안 됨", () => {
    expect(isAdminUser({ identities: [{ provider: "kakao", identity_data: { email: "admin@example.com", email_verified: true } }] } as never, list)).toBe(false);
    expect(isAdminUser(google("admin@example.com"), "")).toBe(false);
    expect(isAdminUser(google(""), ",")).toBe(false);
    expect(isAdminUser({ identities: undefined }, list)).toBe(false);
  });
});

describe("가입 입력", () => {
  const ok = { nickname: " 픽커 1234 ", over14: "on", terms: "on" };
  it("필수만 채워도 된다", () => {
    expect(signupSchema.parse(ok)).toMatchObject({ nickname: "픽커 1234", ageBand: null, gender: null, marketing: false, consentDemo: false });
    expect(signupSchema.parse({ ...ok, ageBand: "", gender: "" }).consentDemo).toBe(false);
  });
  it.each([["over14"], ["terms"]])("%s 를 빼면 거절", (k) => expect(signupSchema.safeParse({ ...ok, [k]: undefined }).success).toBe(false));
  it("목록에 없는 값은 거절", () => {
    expect(signupSchema.safeParse({ ...ok, ageBand: "10s" }).success).toBe(false);
    expect(memberInfoSchema.safeParse({ gender: "x" }).success).toBe(false);
  });
  it("연령대·성별을 알려 준 경우에만 집계에 쓴다", () => {
    expect(memberInfoSchema.parse({ ageBand: "20s" }).consentDemo).toBe(true);
    expect(memberInfoSchema.parse({ gender: "none" }).consentDemo).toBe(false);
    expect(memberInfoSchema.parse({ gender: "female", marketing: "on" })).toMatchObject({ consentDemo: true, marketing: true });
  });
});

describe("앱 안의 브라우저", () => {
  const threads = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Barcelona 350.0";
  const insta = "Mozilla/5.0 (Linux; Android 15; SM-S921N; wv) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 Instagram 350.0 Android";
  const kakao = "Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Mobile KAKAOTALK 11.0";
  const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
  it("알아보기", () => {
    expect(inAppBrowser(threads)).toEqual({ app: "threads", os: "ios" });
    expect(inAppBrowser(insta)).toEqual({ app: "instagram", os: "android" });
    expect(inAppBrowser(kakao)?.app).toBe("kakaotalk");
    expect(inAppBrowser(safari)).toBeNull();
    expect(inAppBrowser(null)).toBeNull();
  });
  it("외부 브라우저 주소", () => {
    const url = "https://dev.fly.or.kr/login?next=%2Fme";
    expect(externalOpenUrl(inAppBrowser(threads)!, url)).toBeNull();
    expect(externalOpenUrl(inAppBrowser(insta)!, url)).toMatch(/^intent:\/\/dev\.fly\.or\.kr\/login\?next=%2Fme#Intent;scheme=https;/);
    expect(externalOpenUrl(inAppBrowser(kakao)!, url)).toContain("kakaotalk://web/openExternal?url=https%3A%2F%2F");
  });
});

it("세션 쿠키 이름: 로그인 도중의 값은 세션이 아니다", () => {
  expect(["pk_auth", "pk_auth.0", "pk_auth.1"].every(isSessionCookie)).toBe(true);
  expect(["pk_auth-code-verifier", "pk_did", "pk_authx"].some(isSessionCookie)).toBe(false);
});
