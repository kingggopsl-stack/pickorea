import { timeAgo } from "@/lib/format";
import { copy } from "@/lib/copy";
import type { Answer } from "@/lib/data/types";
import { Chip } from "@/components/ui/Chip";
import { LikeButton } from "./LikeButton";
import { MoreMenu } from "./MoreMenu";

type Props = {
  answer: Answer;
  liked: boolean;
  mine?: boolean;
  canEdit?: boolean;
  status?: string | null; // 내 답이 숨김·보류일 때 안내
  large?: boolean;
  heading?: string;
  showMenu?: boolean;
  /** v2: 나와 겹친 항목 수 (0이면 칩 없음) */
  overlap?: number;
};

/** 한 사람의 리스트. 항목은 번호 없이 카테고리 색 점 (순위가 아니라 목록) */
export function AnswerCard({ answer, liked, mine = false, canEdit = false, status, large = false, heading, showMenu = true, overlap = 0 }: Props) {
  return (
    <article className={`pk-acard ${mine ? "pk-acard-mine" : ""} ${large ? "!gap-4 !p-6" : ""}`}>
      <div className={`pk-acard-head ${large ? "!text-[15px]" : ""}`}>
        <span className={`pk-avatar ${large ? "!h-9 !w-9 !text-[14px]" : ""}`}>{Array.from(answer.nickname)[0]}</span>
        {heading ?? answer.nickname}
        {answer.source === "editor" && <Chip variant="quiet">{copy.answerCard.editor}</Chip>}
        {mine && <Chip variant="mine">내 답</Chip>}
        {!mine && overlap > 0 && <Chip variant="sponsor">{copy.match.overlap(overlap)}</Chip>}
      </div>
      <ul className="pk-acard-items">
        {answer.items.map((it) => (
          <li key={it.position}>{it.raw_text}</li>
        ))}
      </ul>
      {answer.note && <p className="pk-acard-note">{answer.note}</p>}
      {status && <p className="pk-hint">{status}</p>}
      <div className="pk-acard-foot">
        <LikeButton answerId={answer.id} liked={liked} count={answer.like_count} />
        <span>{timeAgo(answer.created_at)}</span>
        {showMenu && <MoreMenu answerId={answer.id} questionId={answer.question_id} mine={mine} canEdit={canEdit} />}
      </div>
    </article>
  );
}
