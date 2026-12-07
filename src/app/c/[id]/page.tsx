import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { loadQuestionList } from "@/lib/screens";
import { QuestionList } from "@/components/screens/QuestionList";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: id === "all" ? "전체 질문" : (CATEGORIES[id as CategoryId]?.name ?? "질문 모음") };
}

/** S8 질문 모음: 카테고리별 (/c/all = 전체) */
export default async function CategoryListPage({ params, searchParams }: Props) {
  const [{ id }, { s }] = await Promise.all([params, searchParams]);
  const data = await loadQuestionList("category", id, s === "closed" ? "closed" : "open");
  if (!data) notFound();
  return <QuestionList data={data} />;
}
