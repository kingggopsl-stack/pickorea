import type { Metadata } from "next";
import { canOfferLogin, getMember } from "@/lib/auth/member";
import { getAdmin } from "@/lib/auth/requireAdmin";
import { loadSettings } from "@/lib/screens";
import { Settings } from "@/components/screens/Settings";

export const metadata: Metadata = { title: "설정", robots: { index: false } };

/** v2.4 내 페이지 › 설정 */
export default async function SettingsPage() {
  const [{ nickname }, member, canLogin, admin] = await Promise.all([loadSettings(), getMember(), canOfferLogin(), getAdmin()]);
  const p = member?.profile;
  return <Settings nickname={nickname} member={p ? { ageBand: p.age_band, gender: p.gender, marketing: p.consent_marketing } : null} canLogin={canLogin} isAdmin={!!admin} />;
}
