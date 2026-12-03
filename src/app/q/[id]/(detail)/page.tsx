import Link from "next/link";
import { getMyAnswer, getQuestion, likedByMe, listAnswers, type AnswerSort } from "@/lib/data/queries";
import { isOpen } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { catClass } from "@/lib/categories";
import { AnswerCard } from "@/components/answer/AnswerCard";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string; more?: string }> };

/** S2 답변 탭: 최신순·공감순, 내 답은 맨 위 고정 */
export default async function AnswersPage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const sort: AnswerSort = sp.sort === "liked" ? "liked" : "latest";
  const limit = sp.more === "1" ? 200 : 50;
  const question = (await getQuestion(id))!;
  const deviceId = await readDeviceId();
  const [answers, myAnswer] = await Promise.all([listAnswers(id, sort, limit), getMyAnswer(id, deviceId)]);
  const others = answers.filter((a) => a.id !== myAnswer?.id);
  const liked = await likedByMe([...(myAnswer ? [myAnswer.id] : []), ...others.map((a) => a.id)], deviceId);
  const canEdit = isOpen(question);

  const seg = (value: AnswerSort, label: string) => (
    <Link className="pk-seg inline-flex items-center" href={value === "latest" ? "?" : `?sort=${value}`} aria-pressed={sort === value} replace scroll={false}>
      {label}
    </Link>
  );

  return (
    <>
      <div className="flex gap-2 px-4 py-3">
        {seg("latest", "최신순")}
        {seg("liked", "공감순")}
      </div>
      <div className={`${catClass(question.category)} flex flex-col gap-3 px-4`}>
        {myAnswer && (
          <AnswerCard
            answer={myAnswer}
            liked={liked.has(myAnswer.id)}
            mine
            canEdit={canEdit}
            status={myAnswer.is_hidden ? "신고가 쌓여 숨겨진 답이에요. 운영자가 확인하고 있어요." : myAnswer.is_pending ? "확인 후 공개돼요." : null}
          />
        )}
        {others.map((a) => (
          <AnswerCard key={a.id} answer={a} liked={liked.has(a.id)} />
        ))}
        {answers.length === 0 && !myAnswer && (
          <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">아직 답이 없어요. 첫 번째로 적어보세요.</p>
        )}
        {answers.length >= limit && limit < 200 && (
          <Link className="pk-btn pk-btn-outline pk-btn-block" href={`?${sort === "liked" ? "sort=liked&" : ""}more=1`} scroll={false}>
            더 보기
          </Link>
        )}
      </div>
    </>
  );
}
