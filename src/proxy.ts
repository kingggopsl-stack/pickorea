import { NextResponse, type NextRequest } from "next/server";

const DEVICE_COOKIE = "pk_did";

/** 첫 방문에 기기 ID 쿠키를 발급한다 (로그인 없는 MVP의 참여 신원) */
export function proxy(request: NextRequest) {
  if (request.cookies.has(DEVICE_COOKIE)) return NextResponse.next();
  const id = crypto.randomUUID();
  // 같은 요청의 서버 컴포넌트도 바로 읽을 수 있게 요청 쿠키에도 넣는다
  request.cookies.set(DEVICE_COOKIE, id);
  const res = NextResponse.next({ request });
  res.cookies.set(DEVICE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365 * 2,
    path: "/",
  });
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts/|favicon.ico|.*\.(?:png|jpg|svg|ico|ttf|woff2)$).*)"],
};
