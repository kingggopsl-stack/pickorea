import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { answerCount, getMyAnswer, getQuestion, myNickname } from "@/lib/data/queries";
import { isOpen } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { QuestionHeader } from "@/components/question/QuestionHeader";
import { QuestionTabs } from "@/components/question/QuestionTabs";
import { ComposeSheet } from "@/components/answer/ComposeSheet";
import { BottomBar } from "@/components/ui/BottomBar";
import { TrackView } from "@/components/ui/TrackView";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const q = await getQuestion(Number((await params).id));
  if (!q) return {};
  const description = q.description ?? "정답 없는 질문에 각자의 리스트를 적어요";
  // 레이아웃의 openGraph 가 상위 opengraph-image 를 덮어쓰므로 이미지를 직접 지정한다
  const images = [{ url: `/q/${q.id}/opengraph-image`, width: 1200, height: 630 }];
  return { title: q.title, description, openGraph: { title: q.title, description, images }, twitter: { card: "summary_large_image", images } };
}

/** S2 질문 상세: 질문 헤더 + [답변][TOP] 탭 + 하단 고정 버튼. S3 답 작성 시트도 여기서 연다 */
export default async function QuestionLayout({ params, children }: Params & { children: React.ReactNode }) {
  const id = Number((await params).id);
  const question = await getQuestion(id);
  if (!question) notFound();
  const deviceId = await readDeviceId();
  const [count, myAnswer, nickname] = await Promise.all([answerCount(id), getMyAnswer(id, deviceId), myNickname(deviceId)]);
  const open = isOpen(question);

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] pb-32">
      <TrackView event="question_view" params={{ question_id: id }} />
      <QuestionHeader question={question} count={count} closed={!open} />
      <QuestionTabs questionId={id} count={count} />
      {children}
      <BottomBar>
        {!open ? (
          <span className="pk-btn pk-btn-block bg-card-sunken text-ink-faint">마감된 질문이에요</span>
        ) : myAnswer ? (
          <Link className="pk-btn pk-btn-outline pk-btn-block" href={`/a/${myAnswer.id}`}>
            내 답 보기
          </Link>
        ) : (
          <Link className="pk-btn pk-btn-primary pk-btn-block" href="?write=1" scroll={false}>
            나도 적기
          </Link>
        )}
      </BottomBar>
      {open && (
        <Suspense>
          <ComposeSheet question={question} myAnswer={myAnswer} savedNickname={nickname} />
        </Suspense>
      )}
    </div>
  );
}
