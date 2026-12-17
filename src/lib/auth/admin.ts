import type { User } from "@supabase/supabase-js";

/**
 * 관리자 = ADMIN_EMAILS 에 적힌 주소의 구글 계정으로 로그인한 사람.
 * 다른 방법(카카오·이메일)의 주소는 본인 것인지 믿을 수 없어 구글 계정 정보에 있는 주소만 본다.
 */
export function isAdminUser(user: Pick<User, "identities">, list = process.env.ADMIN_EMAILS): boolean {
  const allowed = new Set((list ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
  return (user.identities ?? []).some((i) => {
    const email = i.identity_data?.email;
    return i.provider === "google" && i.identity_data?.email_verified === true && typeof email === "string" && allowed.has(email.toLowerCase());
  });
}
