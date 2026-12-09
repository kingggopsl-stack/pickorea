import type { Metadata } from "next";
import { loadSettings } from "@/lib/screens";
import { Settings } from "@/components/screens/Settings";

export const metadata: Metadata = { title: "설정", robots: { index: false } };

/** v2.4 내 페이지 › 설정 */
export default async function SettingsPage() {
  const { nickname } = await loadSettings();
  return <Settings nickname={nickname} />;
}
