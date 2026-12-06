import { loadHome } from "@/lib/screens";
import { Home } from "@/components/screens/Home";

export const dynamic = "force-dynamic";

/** S1 홈 */
export default async function HomePage() {
  const data = await loadHome();
  return <Home data={data} />;
}
