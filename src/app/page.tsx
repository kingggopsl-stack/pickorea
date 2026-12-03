import Link from "next/link";
import { answerCounts, listQuestions, myQuestionIds, previews } from "@/lib/data/queries";
import { isOpen } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { TOP_MIN_ANSWERS } from "@/lib/format";
import { Wordmark } from "@/components/ui/Wordmark";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { FeatureQuestionCard, QuestionCard } from "@/components/question/QuestionCard";

export const dynamic = "force-dynamic";

/** S1 홈 · 질문 피드 */
export default async function HomePage() {
  const [questions, deviceId] = await Promise.all([listQuestions(), readDeviceId()]);
  const ids = questions.map((q) => q.id);
  const [counts, tops, mine] = await Promise.all([answerCounts(ids), previews(ids), myQuestionIds(deviceId)]);

  const now = Date.now();
  const open = questions.filter((q) => isOpen(q, now));
  const closed = questions.filter((q) => !isOpen(q, now));
  const [today, ...rest] = open;
  const count = (id: number) => counts.get(id) ?? 0;
  // TOP 공개 규칙과 같게: 답변 10개 이상일 때만 미리보기
  const preview = (id: number) => (count(id) >= TOP_MIN_ANSWERS ? (tops.get(id) ?? []) : []);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[960px] flex-col">
      <header className="flex h-14 items-center justify-between pr-2 pl-4">
        <h1>
          <Wordmark size={24} />
        </h1>
        <Link className="pk-icon-btn" href="/me" aria-label="내 기록">
          <Icon name="list" />
        </Link>
      </header>

      {today ? (
        <section className="px-4 pt-2 md:max-w-[480px]" aria-label="오늘의 질문">
          <FeatureQuestionCard question={today} count={count(today.id)} preview={preview(today.id)} participated={mine.has(today.id)} />
        </section>
      ) : (
        <p className="px-4 py-10 text-body text-ink-muted">지금 열려 있는 질문이 없어요. 곧 새 질문이 올라와요.</p>
      )}

      {rest.length > 0 && (
        <>
          <div className="flex items-baseline justify-between px-4 pt-7 pb-1">
            <h2 className="text-title">진행 중인 질문</h2>
            <span className="text-caption text-ink-muted">{rest.length}개</span>
          </div>
          <div className="pk-feed pk-feed-narrow !max-w-none pt-2 md:columns-3">
            {rest.map((q) => (
              <QuestionCard key={q.id} question={q} count={count(q.id)} preview={preview(q.id)} participated={mine.has(q.id)} />
            ))}
          </div>
        </>
      )}

      {closed.length > 0 && (
        <>
          <div className="flex items-baseline justify-between px-4 pt-5 pb-1">
            <h2 className="text-title">마감된 질문</h2>
            <span className="text-caption text-ink-muted">{closed.length}개</span>
          </div>
          <div className="pk-feed pk-feed-narrow !max-w-none pt-2 md:columns-3">
            {closed.map((q) => (
              <QuestionCard key={q.id} question={q} count={count(q.id)} preview={preview(q.id)} participated={mine.has(q.id)} closed />
            ))}
          </div>
        </>
      )}

      <SiteFooter />
    </div>
  );
}
