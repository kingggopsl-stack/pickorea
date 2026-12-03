import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMyAnswer, getQuestion, listQuestions, myItemRanks, myQuestionIds } from "@/lib/data/queries";
import { isOpen } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { fmt } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { Chip } from "@/components/ui/Chip";
import { ShareCardPreview } from "@/components/share/ShareCardPreview";
import { ShareActions } from "@/components/share/ShareActions";

export const metadata: Metadata = { title: "등록 완료", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ edited?: string }> };

/** S4 등록 완료: 리스트 카드 미리보기, 내 항목별 순위, 공유 */
export default async function DonePage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const question = await getQuestion(id);
  if (!question) notFound();
  const deviceId = await readDeviceId();
  const myAnswer = await getMyAnswer(id, deviceId);
  if (!myAnswer) redirect(`/q/${id}`);
  const edited = (await searchParams).edited === "1";
  const [ranks, questions, mine] = await Promise.all([myItemRanks(myAnswer.id), listQuestions(), myQuestionIds(deviceId)]);
  const next = questions.find((q) => q.id !== id && isOpen(q) && !mine.has(q.id));

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <header className="flex h-14 items-center justify-end px-1">
        <Link className="pk-icon-btn" href={`/q/${id}`} aria-label="닫기">
          <Icon name="close" />
        </Link>
      </header>

      <div className="flex flex-col gap-1 px-4">
        <h1 className="text-title-lg">{edited ? "수정됐어요" : "등록됐어요"}</h1>
        <p className="text-body text-ink-muted">
          {myAnswer.is_pending ? "확인 후 공개돼요. 카드는 지금 저장할 수 있어요" : "카드를 저장해 스토리에 올려보세요"}
        </p>
      </div>

      <div className="flex justify-center px-4 pt-5">
        <ShareCardPreview question={question} items={myAnswer.items.map((i) => i.raw_text)} nickname={myAnswer.nickname} />
      </div>

      {!myAnswer.is_pending && !myAnswer.is_hidden && (
        <section className="mx-4 mt-5 rounded-lg border border-line bg-card px-5 py-1" aria-label="내 항목 순위">
          {ranks.map((r, i) => {
            const others = r.mentions - 1;
            return (
              <div
                key={r.item_id}
                className={`grid grid-cols-[60px_1fr] items-center gap-x-3 py-3 ${i < ranks.length - 1 ? "border-b border-line" : ""}`}
              >
                {others <= 0 ? (
                  <span className="row-span-2">
                    <Chip variant="quiet">처음</Chip>
                  </span>
                ) : (
                  <span className="pk-num row-span-2 whitespace-nowrap text-[32px] leading-9 font-extrabold tracking-[-0.02em]">
                    {r.rank}
                    <span className="text-[13px] font-semibold">위</span>
                  </span>
                )}
                <span className="text-body-lg !font-semibold">{r.raw_text}</span>
                <span className="pk-num text-caption text-ink-muted">
                  {others <= 0 ? "당신이 처음 적었어요" : `${fmt(others)}명과 같아요`}
                </span>
              </div>
            );
          })}
        </section>
      )}

      <ShareActions answerId={myAnswer.id} questionTitle={question.title} />

      <nav className="flex justify-between px-4 pt-2 pb-6" aria-label="다음 행동">
        <Link className="pk-btn pk-btn-ghost !h-11 !text-ink" href={`/q/${id}`}>
          다른 사람 답 구경하기
        </Link>
        <Link className="pk-btn pk-btn-ghost !h-11 !text-ink" href={next ? `/q/${next.id}` : "/"}>
          다음 질문
        </Link>
      </nav>
    </div>
  );
}
