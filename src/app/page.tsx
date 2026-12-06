import { loadHome } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { HomeA } from "@/components/variant-a/HomeA";

export const dynamic = "force-dynamic";

/** S1 홈 — 데이터는 공통(loadHome), 화면만 A/C 두 벌 */
export default async function HomePage() {
  const [data, variant] = await Promise.all([loadHome(), readVariant()]);
  void variant;
  return <HomeA data={data} />;
}
