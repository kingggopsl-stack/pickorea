import type { Metadata } from "next";
import { loadVault } from "@/lib/screens";
import { Vault } from "@/components/screens/Vault";

export const metadata: Metadata = { title: "나의 취향 보관함", robots: { index: false } };

/** S6 나의 취향 보관함 (P-01) */
export default async function VaultPage() {
  const data = await loadVault();
  return <Vault data={data} />;
}
