import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAnswer, getQuestion } from "@/lib/data/queries";
import { loadAnswerDetail } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { copy } from "@/lib/copy";
import { AnswerDetailA } from "@/components/variant-a/AnswerDetailA";
import { AnswerDetailC } from "@/components/variant-c/AnswerDetailC";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const answer = await getAnswer((await params).id);
  if (!answer) return {};
  const q = await getQuestion(answer.question_id);
  const title = `${copy.answer.listOf(answer.nickname)} · ${q?.title ?? ""}`;
  const description = answer.items.map((i) => i.raw_text).join(", ");
  const images = [{ url: `/a/${answer.id}/opengraph-image`, width: 1200, height: 630 }];
  return { title, description, openGraph: { title, description, images }, twitter: { card: "summary_large_image", images } };
}

/** S5 답 상세 (공유 링크로 들어오는 곳) */
export default async function AnswerPage({ params }: Props) {
  const [data, variant] = await Promise.all([loadAnswerDetail((await params).id), readVariant()]);
  if (!data) notFound();
  return variant === "C" ? <AnswerDetailC data={data} /> : <AnswerDetailA data={data} />;
}
