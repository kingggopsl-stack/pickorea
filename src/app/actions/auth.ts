"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adminDb } from "@/lib/supabase/admin";
import { authClient } from "@/lib/supabase/auth";
import { DB_SCHEMA } from "@/lib/supabase/schema";
import { resetDeviceId } from "@/lib/device";
import { errorMessage } from "@/lib/errors";
import { isAdminUser } from "@/lib/auth/admin";
import { getAuthUser, getMember, getProfile, linkCurrentDevice, loginProviders, type Provider } from "@/lib/auth/member";
import { requestOrigin, safeNext } from "@/lib/auth/next";
import { memberInfoSchema, signupSchema } from "@/lib/auth/profile";
import { LOGIN_COOKIE, readLoginState, setLoginEvent } from "@/lib/auth/state";

export type FormState = { error?: string; field?: string; ok?: boolean };

/**
 * Supabase 로그인 계정 삭제. 이미 없으면 지운 것으로 본다.
 * 로그인 계정은 dev(beta)와 운영(prod)이 함께 쓴다. dev 에서 지우면 운영 회원 정보까지 사라지므로 dev 에서는 남겨 둔다
 */
async function deleteAccount(userId: string): Promise<boolean> {
  if (DB_SCHEMA === "beta") return true;
  const { error } = await adminDb().auth.admin.deleteUser(userId);
  if (!error || error.code === "user_not_found") return true;
  console.error("[auth] deleteUser", error.message);
  return false;
}

/** 카카오·구글 로그인 시작 → 각 회사의 로그인 화면 → /auth/callback */
export async function startLogin(form: FormData): Promise<void> {
  const provider = form.get("provider") as Provider;
  const next = safeNext(form.get("next"));
  if (!(await loginProviders()).includes(provider)) redirect("/login?error=failed");

  const origin = requestOrigin(await headers());
  const { data, error } = await (await authClient()).auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
  });
  if (error || !data.url) redirect("/login?error=failed");
  (await cookies()).set(LOGIN_COOKIE, JSON.stringify({ provider, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60,
    path: "/",
  });
  redirect(data.url);
}

/** /welcome: 동의를 받고 회원을 만든 뒤 이 기기의 기록을 연결한다 */
export async function completeSignup(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, field: String(issue.path[0]) };
  }
  const v = parsed.data;
  const db = adminDb();
  const banned = await db.rpc("contains_banned", { t: v.nickname });
  if (banned.error) return { error: errorMessage(banned.error) };
  if (banned.data) return { error: errorMessage({ message: "banned_content" }), field: "nickname" };

  const { error } = await db.from("profiles").insert({
    user_id: user.id,
    nickname: v.nickname,
    age_band: v.ageBand,
    gender: v.gender,
    consent_demo: v.consentDemo,
    consent_marketing: v.marketing,
    marketing_agreed_at: v.marketing ? new Date().toISOString() : null,
    is_over_14: true,
    is_admin: isAdminUser(user),
  });
  // 23505 = 이미 가입됨 (버튼을 두 번 누름, 연결만 실패해 다시 시도) → 연결부터 이어서 한다
  if (error && error.code !== "23505") return { error: errorMessage(error) };
  try {
    await linkCurrentDevice(user.id);
  } catch (e) {
    console.error("[signup] link_device", (e as Error).message);
    return { error: errorMessage(null) };
  }
  const { next } = await readLoginState();
  (await cookies()).delete(LOGIN_COOKIE);
  await setLoginEvent("welcome_done", v.consentDemo ? "1" : "0");
  revalidatePath("/", "layout");
  redirect(next);
}

/** 가입을 그만둠(만 14세 미만 포함): 방금 만들어진 로그인 계정을 지운다. 이미 회원이면 아무것도 하지 않는다 */
export async function cancelSignup(_prev: FormState): Promise<FormState> {
  const user = await getAuthUser();
  if (user) {
    if (await getProfile(user.id)) redirect("/me");
    if (!(await deleteAccount(user.id))) return { error: "로그인 정보를 지우지 못했어요. 한 번 더 눌러 주세요" };
    await (await authClient()).auth.signOut({ scope: "local" });
  }
  (await cookies()).delete(LOGIN_COOKIE);
  revalidatePath("/", "layout");
  redirect("/login?done=cancelled");
}

/** 설정: 연령대·성별·마케팅 수신 */
export async function updateMemberInfo(_prev: FormState, form: FormData): Promise<FormState> {
  const member = await getMember();
  if (!member) redirect("/login?next=/me/settings");
  const parsed = memberInfoSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const now = new Date().toISOString();
  const { error } = await adminDb()
    .from("profiles")
    .update({
      age_band: v.ageBand,
      gender: v.gender,
      consent_demo: v.consentDemo,
      consent_marketing: v.marketing,
      ...(v.marketing !== member.profile.consent_marketing && { marketing_agreed_at: v.marketing ? now : null }),
      updated_at: now,
    })
    .eq("user_id", member.user.id);
  if (error) return { error: errorMessage(error) };
  revalidatePath("/me/settings");
  return { ok: true };
}

/** 로그아웃: 이 기기는 새 기기로 시작한다. 회원의 기록은 다시 로그인하면 이어진다 */
export async function logout(): Promise<void> {
  await (await authClient()).auth.signOut({ scope: "local" });
  await resetDeviceId();
  revalidatePath("/", "layout");
  redirect("/me");
}

/** 탈퇴: 답을 지우거나(delete) 이름을 떼고 남긴다(keep) → 로그인 계정 삭제 */
export async function withdraw(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  const mode = form.get("mode");
  if (mode !== "delete" && mode !== "keep") return { error: "답을 어떻게 할지 골라 주세요" };
  const db = adminDb();
  const { error } = await db.rpc("withdraw_member", { p_user_id: user.id, p_delete_answers: mode === "delete" });
  if (error) return { error: errorMessage(error) };
  // 여기서 실패하면 로그인은 남아 있으니 같은 버튼으로 다시 할 수 있다 (위 함수는 여러 번 불러도 된다)
  if (!(await deleteAccount(user.id))) return { error: "탈퇴를 끝내지 못했어요. 한 번 더 눌러 주세요" };
  await (await authClient()).auth.signOut({ scope: "local" });
  await resetDeviceId();
  revalidatePath("/", "layout");
  redirect("/login?done=withdrawn");
}
