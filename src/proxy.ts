import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { AUTH_COOKIE, isSessionCookie } from "@/lib/supabase/authCookie";
import { DB_SCHEMA } from "@/lib/supabase/schema";
import { isAdminUser } from "@/lib/auth/admin";

const DEVICE_COOKIE = "pk_did";
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 2;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 첫 방문에 기기 ID 쿠키(pk_did)를 발급하고 devices 행을 만든다. 로그인한 사람이면 세션을 갱신한다.
 * /admin 은 관리자가 아니면 404 (화면·Server Action 이 requireAdmin, DB 가 RLS 로 다시 확인한다).
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const existingId = request.cookies.get(DEVICE_COOKIE)?.value;
  const newId = existingId && UUID_RE.test(existingId) ? null : crypto.randomUUID();
  const hasSession = request.cookies.getAll().some((c) => isSessionCookie(c.name));
  const isAdminPath = /^\/admin(\/|$)/.test(request.nextUrl.pathname);
  if (isAdminPath && !hasSession) return notFound(request);
  if (!newId && !hasSession) return NextResponse.next();

  // 같은 요청의 서버 컴포넌트도 바로 읽을 수 있게 요청 쿠키에도 넣는다
  if (newId) request.cookies.set(DEVICE_COOKIE, newId);
  const res = hasSession ? await refreshSession(request, isAdminPath) : NextResponse.next({ request });
  if (!newId) return res;

  const base = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  res.cookies.set(DEVICE_COOKIE, newId, { ...base, httpOnly: true, maxAge: DEVICE_COOKIE_MAX_AGE });

  // devices 행 만들기 (응답을 기다리게 하지 않음). 생성 시각은 신고 24시간 규칙에 쓴다
  event.waitUntil(registerDevice(newId));
  return res;
}

/** 없는 주소로 바꿔 보여 준다 (404 화면) */
function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL("/_none", request.url));
}

/** 만료가 가까운 로그인 세션을 새로 받아 요청과 응답 쿠키에 넣는다. 실패하면 로그인 전처럼 보인다 */
async function refreshSession(request: NextRequest, adminOnly: boolean): Promise<NextResponse> {
  let res = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return adminOnly ? notFound(request) : res;
  const supabase = createServerClient(url, key, {
    cookieOptions: AUTH_COOKIE,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        res = NextResponse.next({ request });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) res.headers.set(k, v);
      },
    },
  });
  try {
    if (!adminOnly) await supabase.auth.getClaims();
    else {
      const { data } = await supabase.auth.getUser();
      if (!data.user || !isAdminUser(data.user)) return notFound(request);
    }
  } catch {
    // 세션 확인 실패로 화면이 막히지 않게 한다 (관리자 화면은 막는다)
    if (adminOnly) return notFound(request);
  }
  return res;
}

async function registerDevice(deviceId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/rpc/register_device`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Content-Profile": DB_SCHEMA },
      body: JSON.stringify({ p_device_id: deviceId }),
    });
  } catch {
    // 실패해도 첫 쓰기(submit_answer 등)에서 다시 만든다
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts/|covers/|favicon.ico|.*\.(?:png|jpg|svg|ico|ttf|woff2)$).*)"],
};
