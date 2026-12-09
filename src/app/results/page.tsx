import type { Metadata } from "next";
import { loadResults } from "@/lib/screens";
import { parseResults } from "@/lib/subnav";
import { Results } from "@/components/screens/Results";

export const metadata: Metadata = { title: "결과", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** S10 결과 (?f=mine|all|<카테고리>&sort=new|popular). 칩·정렬은 화면 안에서 바꾼다 */
export default async function ResultsPage({ searchParams }: Props) {
  const [q, data] = await Promise.all([searchParams, loadResults()]);
  return <Results data={data} initial={parseResults(q)} />;
}
