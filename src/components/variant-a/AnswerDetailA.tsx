import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import type { AnswerDetailData } from "@/lib/screens";
import { Wordmark } from "@/components/ui/Wordmark";
import { BottomBar } from "@/components/ui/BottomBar";
import { TrackView } from "@/components/ui/TrackView";
import { QuestionTags } from "@/components/question/QuestionTags";
import { AnswerCard } from "@/components/answer/AnswerCard";
import { RankList } from "@/components/rank/RankList";

/** S5 답 상세 (A안): 기존 + 결과 TOP 3 + [나도 적고 비교하기], 답했으면 "이 답과 n개 겹쳐요" */
export function AnswerDetailA({ data }: { data: AnswerDetailData }) {
  const { answer, question: q, count, top, myAnswer, mine, open, overlap } = data;
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] pb-32">
      <TrackView event="answer_card_view" params={{ question_id: q.id, mine }} />
      <header className="flex h-14 items-center justify-between px-4">
        <Link href="/" aria-label="Pickorea 홈">
          <Wordmark size={22} />
        </Link>
        <span className="text-caption text-ink-muted">답변 {fmt(count)}개</span>
      </header>

      <div className={`${catClass(q.category)} flex flex-col gap-4 px-4 pt-2`}>
        <div className="flex flex-col gap-2.5">
          <QuestionTags question={q} />
          <h1 className="text-title-lg">
            <Link href={`/q/${q.id}`}>{q.title}</Link>
          </h1>
        </div>

        <AnswerCard answer={answer} liked={data.liked} large heading={copy.answer.listOf(answer.nickname)} mine={mine} canEdit={open} />
        {overlap != null && overlap > 0 && <p className="text-label">{copy.match.overlapThis(overlap)}</p>}

        {top.length > 0 && (
          <>
            <div className="flex items-baseline justify-between">
              <h2 className="text-title">{copy.answer.top3}</h2>
              <Link href={`/q/${q.id}/result`} className="text-caption !font-semibold text-ink-muted underline">
                {copy.answer.allResult}
              </Link>
            </div>
            <RankList rows={top} total={count} label={copy.answer.top3} myItemIds={new Set((myAnswer?.items ?? []).map((i) => i.item_id!))} />
          </>
        )}
      </div>

      <BottomBar>
        <Link className="pk-btn pk-btn-outline flex-1 !px-3" href={`/q/${q.id}`}>
          {copy.answer.allAnswers}
        </Link>
        {open && (
          <Link className="pk-btn pk-btn-primary flex-[1.6]" href={`/q/${q.id}?write=1`}>
            {myAnswer ? copy.detail.edit : copy.answer.writeCompare}
          </Link>
        )}
      </BottomBar>
    </div>
  );
}
