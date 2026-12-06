import Link from "next/link";
import { copy } from "@/lib/copy";
import type { AnswersData } from "@/lib/screens";
import { MiniAnswer } from "./MiniAnswer";

/** S2 답변 탭 (C안): 답 카드를 작은 흰 티켓으로 */
export function AnswersC({ data }: { data: AnswersData }) {
  const { sort, myAnswer, others, liked, canEdit } = data;
  const seg = (value: "latest" | "liked", label: string) => (
    <Link
      className={`c-btn !h-9 !px-4 !text-[13px] ${sort === value ? "c-btn-lime" : "c-btn-glass"}`}
      href={value === "latest" ? "?" : `?sort=${value}`}
      aria-pressed={sort === value}
      replace
      scroll={false}
    >
      {label}
    </Link>
  );
  return (
    <div className="flex flex-col gap-3 px-4 pt-4">
      <div className="flex gap-2">
        {seg("latest", copy.detail.latest)}
        {seg("liked", copy.detail.liked)}
      </div>
      {myAnswer && (
        <MiniAnswer
          answer={myAnswer}
          liked={liked.has(myAnswer.id)}
          mine
          canEdit={canEdit}
          status={myAnswer.is_hidden ? copy.detail.hidden : myAnswer.is_pending ? copy.detail.pending : null}
        />
      )}
      {others.map((o) => (
        <MiniAnswer key={o.answer.id} answer={o.answer} liked={liked.has(o.answer.id)} overlap={o.overlap} link />
      ))}
      {others.length === 0 && !myAnswer && <p className="c-mini p-5 text-[15px] font-bold">{copy.detail.noAnswers}</p>}
      {data.hasMore && (
        <Link className="c-btn c-btn-glass w-full" href={`?${sort === "liked" ? "sort=liked&" : ""}more=1`} scroll={false}>
          {copy.detail.more}
        </Link>
      )}
    </div>
  );
}
