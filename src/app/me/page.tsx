import type { Metadata } from "next";
import { loadVault } from "@/lib/screens";
import { Vault } from "@/components/screens/Vault";

export const metadata: Metadata = { title: "내 페이지", robots: { index: false } };

/** S6 내 페이지 (P-01 보관함 = 내 리스트) */
export default async function VaultPage() {
  const data = await loadVault();
  return <Vault data={data} />;
}
