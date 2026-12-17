import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/supabase/admin";
import { authClient } from "@/lib/supabase/auth";
import { ensureDeviceId, resetDeviceId } from "@/lib/device";
import { isAdminUser } from "@/lib/auth/admin";
import { getProfile, linkCurrentDevice } from "@/lib/auth/member";
import { requestOrigin } from "@/lib/auth/next";
import { LOGIN_COOKIE, readLoginState, setLoginEvent } from "@/lib/auth/state";

export const dynamic = "force-dynamic";

/** 카카오·구글에서 돌아오는 곳: 세션 만들기 → 처음이면 /welcome, 회원이면 기기를 연결하고 원래 화면으로 */
export async function GET(request: NextRequest) {
  const origin = requestOrigin(request.headers);
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), { headers: { "Cache-Control": "private, no-store" } });
  const q = request.nextUrl.searchParams;
  const code = q.get("code");
  if (!code) return go(`/login?error=${q.get("error") === "access_denied" ? "cancelled" : "failed"}`);

  const supabase = await authClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return go("/login?error=failed");

  const user = data.user;
  const { provider, next } = await readLoginState();
  try {
    const profile = await getProfile(user.id);
    if (!profile) {
      // 다른 회원이 쓰던 기기면 새 기기로 시작한다 (그 회원의 닉네임이 가입 화면에 보이지 않게)
      const device = await adminDb().rpc("register_device", { p_device_id: await ensureDeviceId() });
      if (device.error) throw new Error(device.error.message);
      if ((device.data as { user_id: string | null }).user_id) await resetDeviceId();
      return go("/welcome");
    }
    // ADMIN_EMAILS 가 바뀌면 다음 로그인 때 맞춘다
    const admin = isAdminUser(user);
    if (admin !== profile.is_admin) {
      const r = await adminDb().from("profiles").update({ is_admin: admin }).eq("user_id", user.id);
      if (r.error) throw new Error(r.error.message);
    }
    await linkCurrentDevice(user.id);
  } catch (e) {
    console.error("[auth/callback]", (e as Error).message);
    await supabase.auth.signOut({ scope: "local" });
    return go("/login?error=failed");
  }
  (await cookies()).delete(LOGIN_COOKIE);
  await setLoginEvent("login_done", provider ?? "unknown");
  return go(next);
}
