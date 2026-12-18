import Link from "@/components/ui/Link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { AnswerSort } from "@/lib/data/queries";
import type { AnswersData } from "@/lib/screens";
import { AnswerCard } from "@/components/answer/AnswerCard";

/** S2 답변 탭: 최신순·공감순, 내 답 맨 위 고정, 남의 답에 "n개 겹침" */
export function Answers({ data }: { data: AnswersData }) {
  const { question, sort, myAnswer, others, liked, canEdit } = data;
  const seg = (value: AnswerSort, label: string) => (
    <Link className="pk-seg inline-flex items-center" href={value === "latest" ? "?" : `?sort=${value}`} aria-pressed={sort === value} replace scroll={false}>
      {label}
    </Link>
  );
  return (
    <>
      <div className="flex gap-2 px-4 py-3">
        {seg("latest", copy.detail.latest)}
        {seg("liked", copy.detail.liked)}
      </div>
      <div className={`${catClass(question.category)} flex flex-col gap-3 px-4`}>
        {myAnswer && (
          <AnswerCard
            answer={myAnswer}
            liked={liked.has(myAnswer.id)}
            mine
            canEdit={canEdit}
            status={myAnswer.is_hidden ? copy.detail.hidden : myAnswer.is_pending ? copy.detail.pending : null}
          />
        )}
        {others.map((o) => (
          <AnswerCard key={o.answer.id} answer={o.answer} liked={liked.has(o.answer.id)} overlap={o.overlap} />
        ))}
        {others.length === 0 && !myAnswer && <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">{copy.detail.noAnswers}</p>}
        {data.hasMore && (
          <Link className="pk-btn pk-btn-outline pk-btn-block" href={`?${sort === "liked" ? "sort=liked&" : ""}more=1`} scroll={false}>
            {copy.detail.more}
          </Link>
        )}
      </div>
    </>
  );
}
