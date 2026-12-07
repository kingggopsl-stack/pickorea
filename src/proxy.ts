import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { DB_SCHEMA } from "@/lib/supabase/schema";

const DEVICE_COOKIE = "pk_did";
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 2;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 첫 방문에 기기 ID 쿠키(pk_did)를 발급하고 devices 행을 만든다.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  const existingId = request.cookies.get(DEVICE_COOKIE)?.value;
  const newId = existingId && UUID_RE.test(existingId) ? null : crypto.randomUUID();
  if (!newId) return NextResponse.next();

  // 같은 요청의 서버 컴포넌트도 바로 읽을 수 있게 요청 쿠키에도 넣는다
  request.cookies.set(DEVICE_COOKIE, newId);
  const res = NextResponse.next({ request });
  const base = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  res.cookies.set(DEVICE_COOKIE, newId, { ...base, httpOnly: true, maxAge: DEVICE_COOKIE_MAX_AGE });

  // devices 행 만들기 (응답을 기다리게 하지 않음). 생성 시각은 신고 24시간 규칙에 쓴다
  event.waitUntil(registerDevice(newId));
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
