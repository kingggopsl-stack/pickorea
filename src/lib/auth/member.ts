import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { adminDb } from "@/lib/supabase/admin";
import { authClient } from "@/lib/supabase/auth";
import { isSessionCookie } from "@/lib/supabase/authCookie";
import { ensureDeviceId, resetDeviceId } from "@/lib/device";
import type { AgeBand, Gender } from "./profile";

export type Profile = {
  nickname: string;
  age_band: AgeBand | null;
  gender: Gender | null;
  consent_marketing: boolean;
  is_admin: boolean;
};

export type Provider = "kakao" | "google";
const PROVIDERS: Provider[] = ["kakao", "google"];

async function hasSessionCookie() {
  return (await cookies()).getAll().some((c) => isSessionCookie(c.name));
}

/** 로그인한 계정. 쿠키를 그대로 믿지 않고 Supabase 에 확인한다 */
export const getAuthUser = cache(async (): Promise<User | null> => {
  if (!(await hasSessionCookie())) return null;
  const { data, error } = await (await authClient()).auth.getUser();
  return error ? null : data.user;
});

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await adminDb()
    .from("profiles")
    .select("nickname, age_band, gender, consent_marketing, is_admin")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Profile | null;
}

/** 가입까지 마친 회원. 로그인만 하고 /welcome 을 안 마쳤으면 null */
export const getMember = cache(async (): Promise<{ user: User; profile: Profile } | null> => {
  const user = await getAuthUser();
  const profile = user && (await getProfile(user.id));
  return user && profile ? { user, profile } : null;
});

/** Supabase 에 켜 둔 로그인 방법. 키를 넣기 전에는 빈 목록이라 로그인 입구가 나오지 않는다 (1분마다 확인) */
export async function loginProviders(): Promise<Provider[]> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const { external } = (await res.json()) as { external?: Record<string, boolean> };
    return PROVIDERS.filter((p) => external?.[p] === true);
  } catch {
    return [];
  }
}

/** 로그인을 권할 수 있는지: 로그인 전이고 켜 둔 방법이 있을 때 */
export async function canOfferLogin(): Promise<boolean> {
  return !(await hasSessionCookie()) && (await loginProviders()).length > 0;
}

/** 이 기기의 기록을 회원에 연결한다. 다른 회원이 쓰던 기기면 새 기기 ID 로 시작한다 (남의 기록이 섞이지 않게) */
export async function linkCurrentDevice(userId: string): Promise<void> {
  const link = async (deviceId: string) => {
    const { data, error } = await adminDb().rpc("link_device", { p_device_id: deviceId, p_user_id: userId });
    if (error) throw new Error(error.message);
    return (data as { linked: boolean }).linked;
  };
  if (await link(await ensureDeviceId())) return;
  if (!(await link(await resetDeviceId()))) throw new Error("link_device_failed");
}
