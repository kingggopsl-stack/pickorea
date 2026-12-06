import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getQuestion } from "@/lib/data/queries";
import { loadQuestionShell } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { TrackView } from "@/components/ui/TrackView";
import { QuestionShellA } from "@/components/variant-a/QuestionShellA";
import { QuestionShellC } from "@/components/variant-c/QuestionShellC";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const q = await getQuestion(Number((await params).id));
  if (!q) return {};
  const description = q.description ?? "정답 없는 질문에 각자의 리스트를 적어요";
  // 레이아웃의 openGraph 가 상위 opengraph-image 를 덮어쓰므로 이미지를 직접 지정한다
  const images = [{ url: `/q/${q.id}/opengraph-image`, width: 1200, height: 630 }];
  return { title: q.title, description, openGraph: { title: q.title, description, images }, twitter: { card: "summary_large_image", images } };
}

/** S2 질문 상세: 질문 + [답변][결과] 탭 + 하단 고정 버튼 + S3 답 작성 시트 */
export default async function QuestionLayout({ params, children }: Params & { children: React.ReactNode }) {
  const id = Number((await params).id);
  const [data, variant] = await Promise.all([loadQuestionShell(id), readVariant()]);
  if (!data) notFound();
  return (
    <>
      <TrackView event="question_view" params={{ question_id: id }} />
      {variant === "C" ? <QuestionShellC data={data}>{children}</QuestionShellC> : <QuestionShellA data={data}>{children}</QuestionShellA>}
    </>
  );
}
