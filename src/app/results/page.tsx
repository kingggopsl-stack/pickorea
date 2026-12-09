import type { Metadata } from "next";
import { loadResults } from "@/lib/screens";
import { Results } from "@/components/screens/Results";

export const metadata: Metadata = { title: "결과", robots: { index: false } };

type Props = { searchParams: Promise<{ chip?: string }> };

/** S10 결과 목록 (v2.4): 내가 답한 질문 / 모든 결과 */
export default async function ResultsPage({ searchParams }: Props) {
  const { chip } = await searchParams;
  const data = await loadResults(chip === "all" ? "all" : "mine");
  return <Results data={data} />;
}
