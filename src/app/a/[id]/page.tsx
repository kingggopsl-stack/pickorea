import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { answerCount, getAnswer, getMyAnswer, getQuestion, getTop, likedByMe } from "@/lib/data/queries";
import { isOpen } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { catClass } from "@/lib/categories";
import { fmt, TOP_MIN_ANSWERS } from "@/lib/format";
import { Wordmark } from "@/components/ui/Wordmark";
import { CategoryChip } from "@/components/ui/Chip";
import { BottomBar } from "@/components/ui/BottomBar";
import { TrackView } from "@/components/ui/TrackView";
import { AnswerCard } from "@/components/answer/AnswerCard";
import { RankList } from "@/components/rank/RankList";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const answer = await getAnswer((await params).id);
  if (!answer) return {};
  const q = await getQuestion(answer.question_id);
  const title = `${answer.nickname}님의 리스트 · ${q?.title ?? ""}`;
  const description = answer.items.map((i) => i.raw_text).join(", ");
  const images = [{ url: `/a/${answer.id}/opengraph-image`, width: 1200, height: 630 }];
  return { title, description, openGraph: { title, description, images }, twitter: { card: "summary_large_image", images } };
}

/** S5 답 상세 (공유 링크로 들어오는 곳) */
export default async function AnswerPage({ params }: Props) {
  const answer = await getAnswer((await params).id);
  if (!answer) notFound();
  const question = await getQuestion(answer.question_id);
  if (!question) notFound();
  const deviceId = await readDeviceId();
  const [count, top, myAnswer, liked] = await Promise.all([
    answerCount(question.id),
    getTop(question.id, 3),
    getMyAnswer(question.id, deviceId),
    likedByMe([answer.id], deviceId),
  ]);
  const mine = myAnswer?.id === answer.id;
  const open = isOpen(question);

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] pb-32">
      <TrackView event="answer_card_view" params={{ question_id: question.id, mine }} />
      <header className="flex h-14 items-center justify-between px-4">
        <Link href="/" aria-label="Pickorea 홈">
          <Wordmark size={22} />
        </Link>
        <span className="text-caption text-ink-muted">답변 {fmt(count)}개</span>
      </header>

      <div className={`${catClass(question.category)} flex flex-col gap-4 px-4 pt-2`}>
        <div className="flex flex-col gap-2.5">
          <div>
            <CategoryChip category={question.category} />
          </div>
          <h1 className="text-title-lg">
            <Link href={`/q/${question.id}`}>{question.title}</Link>
          </h1>
        </div>

        <AnswerCard answer={answer} liked={liked.has(answer.id)} large heading={`${answer.nickname}님의 리스트`} mine={mine} canEdit={open} />

        {count >= TOP_MIN_ANSWERS && top.length > 0 && (
          <>
            <div className="flex items-baseline justify-between">
              <h2 className="text-title">이 질문 TOP 3</h2>
              <Link href={`/q/${question.id}/top`} className="text-caption !font-semibold text-ink-muted underline">
                전체 순위
              </Link>
            </div>
            <RankList rows={top} total={count} showPct={false} label="TOP 3" />
          </>
        )}
      </div>

      <BottomBar>
        <Link className="pk-btn pk-btn-outline flex-1 !px-3" href={`/q/${question.id}`}>
          전체 답 보기
        </Link>
        {open && (
          <Link className="pk-btn pk-btn-primary flex-[1.6]" href={`/q/${question.id}?write=1`}>
            {myAnswer ? "내 답 수정" : "나도 적기"}
          </Link>
        )}
      </BottomBar>
    </div>
  );
}
