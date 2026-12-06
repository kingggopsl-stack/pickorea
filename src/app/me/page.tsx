import type { Metadata } from "next";
import { loadVault } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { VaultA } from "@/components/variant-a/VaultA";
import { VaultC } from "@/components/variant-c/VaultC";

export const metadata: Metadata = { title: "나의 취향 보관함", robots: { index: false } };

/** S6 나의 취향 보관함 (P-01) */
export default async function VaultPage() {
  const [data, variant] = await Promise.all([loadVault(), readVariant()]);
  return variant === "C" ? <VaultC data={data} /> : <VaultA data={data} />;
}
