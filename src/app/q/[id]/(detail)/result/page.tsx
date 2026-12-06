import { loadResult } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { ResultA } from "@/components/variant-a/ResultA";
import { ResultC } from "@/components/variant-c/ResultC";

export const revalidate = 60;

type Props = { params: Promise<{ id: string }> };

/** S2 결과 탭 (R-01) */
export default async function ResultPage({ params }: Props) {
  const id = Number((await params).id);
  const [data, variant] = await Promise.all([loadResult(id), readVariant()]);
  return variant === "C" ? <ResultC data={data} /> : <ResultA data={data} />;
}
