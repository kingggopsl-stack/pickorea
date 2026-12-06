import type { AnswerSort } from "@/lib/data/queries";
import { loadAnswers } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { AnswersA } from "@/components/variant-a/AnswersA";
import { AnswersC } from "@/components/variant-c/AnswersC";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string; more?: string }> };

/** S2 답변 탭 */
export default async function AnswersPage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const sort: AnswerSort = sp.sort === "liked" ? "liked" : "latest";
  const [data, variant] = await Promise.all([loadAnswers(id, sort, sp.more === "1"), readVariant()]);
  return variant === "C" ? <AnswersC data={data} /> : <AnswersA data={data} />;
}
