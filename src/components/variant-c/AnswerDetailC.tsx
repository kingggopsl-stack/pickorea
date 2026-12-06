import Link from "next/link";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import type { AnswerDetailData } from "@/lib/screens";
import { Wordmark } from "@/components/ui/Wordmark";
import { TrackView } from "@/components/ui/TrackView";
import { MiniAnswer } from "./MiniAnswer";
import { TicketCover } from "./Ticket";
import { QuestionTagsC } from "./bits";

/** S5 답 상세 (C안): 질문 티켓 머리 + 작은 흰 티켓(답) + 결과 TOP 3 + [나도 적고 비교하기] */
export function AnswerDetailC({ data }: { data: AnswerDetailData }) {
  const { answer, question: q, count, top, myAnswer, mine, open, overlap } = data;
  return (
    <div className="c-root pb-36">
      <TrackView event="answer_card_view" params={{ question_id: q.id, mine }} />
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 px-4">
        <header className="flex h-14 items-center justify-between">
          <Link href="/" aria-label="Pickorea 홈">
            <Wordmark size={22} />
          </Link>
          <span className="c-on-blue-muted text-[13px] font-bold">답변 {fmt(count)}개</span>
        </header>

        <Link href={`/q/${q.id}`} className="c-ticket block pb-4">
          <TicketCover question={q} />
          <div className="flex flex-col gap-2 px-[22px] pt-4">
            <QuestionTagsC question={q} max={2} />
            <h1 className="c-q">{q.title}</h1>
          </div>
        </Link>

        <p className="c-label c-on-blue-muted px-1">{copy.answer.listOf(answer.nickname)}</p>
        <MiniAnswer answer={answer} liked={data.liked} mine={mine} canEdit={open} overlap={overlap ?? 0} />
        {overlap != null && overlap > 0 && <p className="px-1 text-[15px] font-extrabold text-[#D7FF3A]">{copy.match.overlapThis(overlap)}</p>}

        {top.length > 0 && (
          <section className="c-mini flex flex-col gap-2 p-5" aria-label={copy.answer.top3}>
            <div className="flex items-baseline justify-between">
              <h2 className="c-label c-muted">{copy.answer.top3}</h2>
              <Link href={`/q/${q.id}/result`} className="text-[13px] font-extrabold underline">
                {copy.answer.allResult}
              </Link>
            </div>
            {top.map((r) => (
              <p key={r.item_id} className="flex items-baseline gap-3">
                <span className="c-num text-[28px]">{r.rank}</span>
                <span className="c-item flex-1">{r.display_name}</span>
                <span className="c-muted c-num text-[13px] !tracking-normal">{copy.result.people(r.mentions)}</span>
              </p>
            ))}
          </section>
        )}
      </div>
      <div className="c-bottom">
        <div className="flex gap-2">
          <Link className="c-btn c-btn-glass flex-1 !px-3" href={`/q/${q.id}`}>
            {copy.answer.allAnswers}
          </Link>
          {open && (
            <Link className="c-btn c-btn-lime flex-[1.6]" href={`/q/${q.id}?write=1`}>
              {myAnswer ? copy.detail.edit : copy.answer.writeCompare}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
