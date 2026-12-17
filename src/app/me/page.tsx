import type { Metadata } from "next";
import { getMember, loginProviders } from "@/lib/auth/member";
import { loadVault } from "@/lib/screens";
import { parseMe } from "@/lib/subnav";
import { Vault } from "@/components/screens/Vault";

export const metadata: Metadata = { title: "내 페이지", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** S6 내 페이지 (?tab=list|questions|taste, 내 리스트는 &s=&sort=) */
export default async function MePage({ searchParams }: Props) {
  const [q, data, member, providers] = await Promise.all([searchParams, loadVault(), getMember(), loginProviders()]);
  return <Vault data={data} initial={parseMe(q)} login={member ? "member" : providers.length > 0 ? "offer" : "soon"} />;
}
