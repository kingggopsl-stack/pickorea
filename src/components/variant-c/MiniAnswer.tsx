import Link from "next/link";
import { copy } from "@/lib/copy";
import { timeAgo } from "@/lib/format";
import type { Answer } from "@/lib/data/types";
import { LikeButton } from "@/components/answer/LikeButton";
import { MoreMenu } from "@/components/answer/MoreMenu";
import { Perf } from "./Ticket";

type Props = {
  answer: Answer;
  liked?: boolean;
  overlap?: number;
  mine?: boolean;
  canEdit?: boolean;
  status?: string | null;
  link?: boolean;
  showFoot?: boolean;
};

/** 답 카드 (C안): 작은 흰 티켓 (노치 + 절취선, 위 닉네임, 아래 "n개 겹침") */
export function MiniAnswer({ answer, liked = false, overlap = 0, mine = false, canEdit = false, status, link = false, showFoot = true }: Props) {
  const name = (
    <span className="flex items-center gap-2 text-[14px] font-extrabold">
      {answer.nickname}
      {mine && <span className="c-tag c-tag-mine">내 답</span>}
    </span>
  );
  return (
    <article className={`c-mini ${mine ? "outline-2 outline-[#FF3B30]" : ""}`}>
      <div className="flex flex-col gap-2 px-5 pt-4">
        {link ? <Link href={`/a/${answer.id}`}>{name}</Link> : name}
        <ul className="flex flex-col gap-1">
          {answer.items.map((it) => (
            <li key={it.position} className="c-item">
              {it.raw_text}
            </li>
          ))}
        </ul>
        {answer.note && <p className="c-muted text-[15px] font-semibold">{answer.note}</p>}
        {status && <p className="c-muted text-[13px] font-semibold">{status}</p>}
      </div>
      <Perf />
      <div className="pk-acard-foot flex items-center gap-3 px-5 pb-3">
        {overlap > 0 ? <span className="c-tag c-tag-lime">{copy.match.overlap(overlap)}</span> : null}
        {showFoot && (
          <>
            <LikeButton answerId={answer.id} liked={liked} count={answer.like_count} />
            <span>{timeAgo(answer.created_at)}</span>
            <MoreMenu answerId={answer.id} questionId={answer.question_id} mine={mine} canEdit={canEdit} />
          </>
        )}
      </div>
    </article>
  );
}
