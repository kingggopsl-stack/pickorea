import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser, getProfile } from "@/lib/auth/member";
import { readLoginState } from "@/lib/auth/state";
import { loadSettings } from "@/lib/screens";
import { Welcome } from "@/components/screens/Welcome";

export const metadata: Metadata = { title: "가입", robots: { index: false } };

/** v3 첫 로그인: 닉네임·필수 동의·선택 정보 */
export default async function WelcomePage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  if (await getProfile(user.id)) redirect((await readLoginState()).next);
  const { nickname } = await loadSettings();
  return <Welcome nickname={nickname ?? ""} />;
}
