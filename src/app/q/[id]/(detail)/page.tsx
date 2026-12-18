import type { AnswerSort } from "@/lib/data/queries";
import { notFound } from "next/navigation";
import { loadAnswers } from "@/lib/screens";
import { Answers } from "@/components/screens/Answers";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string; more?: string }> };

/** S2 답변 탭 */
export default async function AnswersPage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const sort: AnswerSort = sp.sort === "liked" ? "liked" : "latest";
  const data = await loadAnswers(id, sort, sp.more === "1");
  if (!data) notFound();
  return <Answers data={data} />;
}
