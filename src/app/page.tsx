import { loadHome } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { HomeA } from "@/components/variant-a/HomeA";
import { HomeC } from "@/components/variant-c/HomeC";

export const dynamic = "force-dynamic";

/** S1 홈 — 데이터는 공통(loadHome), 화면만 A/C 두 벌 */
export default async function HomePage() {
  const [data, variant] = await Promise.all([loadHome(), readVariant()]);
  return variant === "C" ? <HomeC data={data} /> : <HomeA data={data} />;
}
