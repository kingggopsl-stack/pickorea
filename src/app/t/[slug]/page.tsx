import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadQuestionList } from "@/lib/screens";
import { QuestionList } from "@/components/screens/QuestionList";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ s?: string }> };

export const metadata: Metadata = { title: "질문 모음" };

/** S8 질문 모음: 주제(키워드)별 */
export default async function TopicListPage({ params, searchParams }: Props) {
  const [{ slug }, { s }] = await Promise.all([params, searchParams]);
  const data = await loadQuestionList("topic", slug, s === "closed" ? "closed" : "open");
  if (!data) notFound();
  return <QuestionList data={data} />;
}
