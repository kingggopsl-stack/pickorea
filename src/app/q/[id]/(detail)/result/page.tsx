import { notFound } from "next/navigation";
import { loadResult } from "@/lib/screens";
import { Result } from "@/components/screens/Result";

export const revalidate = 60;

type Props = { params: Promise<{ id: string }> };

/** S2 결과 탭 (R-01) */
export default async function ResultPage({ params }: Props) {
  const id = Number((await params).id);
  const data = await loadResult(id);
  if (!data) notFound();
  return <Result data={data} />;
}
