import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt, mmdd } from "@/lib/format";
import type { HomeData } from "@/lib/screens";
import { Wordmark } from "@/components/ui/Wordmark";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { Onboarding } from "./Onboarding";
import { FeatureCard, FeedAnswerCard, FreshCard, QuestionCard, ResultCard } from "./cards";

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mt-2 flex items-baseline justify-between">
      <h2 className="text-title">{title}</h2>
      {hint && <span className="text-caption text-ink-muted">{hint}</span>}
    </div>
  );
}

/** S1 홈 (1안): 첫 방문 안내 → 결과 알림 → 오늘의 질문 → 지금 인기(2열) → 새 질문 → 결과 나온 질문 */
export function Home({ data }: { data: HomeData }) {
  const { today, resultReady } = data;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <header className="flex h-14 items-center justify-between pr-2 pl-4">
        <h1>
          <Wordmark size={22} />
        </h1>
        <Link className="pk-icon-btn" href="/me" aria-label={copy.home.vault}>
          <Icon name="list" />
        </Link>
      </header>

      <div className="flex flex-col gap-3 px-4 pb-10">
        <Onboarding ctaHref={today ? `/q/${today.question.id}?write=1` : undefined} />

        {resultReady && (
          <Link
            href={`/q/${resultReady.question.id}/result`}
            className="flex items-center gap-3 rounded-lg border border-line bg-card px-4 py-3.5"
          >
            <span
              className={`${catClass(resultReady.question.category)} pk-num inline-flex h-10 w-10 flex-none items-center justify-center rounded-md bg-cat-soft text-label !font-extrabold`}
              aria-hidden="true"
            >
              {mmdd(resultReady.question.closes_at).slice(3)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-[14px] font-bold">{copy.home.resultReady}</b>
              <span className="truncate text-caption text-ink-muted">
                {resultReady.question.title} · 답변 {fmt(resultReady.count)}개
              </span>
            </span>
            <Icon name="back" className="h-5 w-5 rotate-180 text-ink-muted" />
          </Link>
        )}

        {today ? (
          <section aria-label={copy.home.today}>
            <FeatureCard s={today} />
          </section>
        ) : (
          <p className="py-10 text-body text-ink-muted">{copy.home.empty}</p>
        )}

        {data.popular.length > 0 && (
          <>
            <SectionTitle title={copy.home.popular} hint={copy.home.popularHint} />
            <div className="columns-2 gap-3 [&>*]:mb-3 [&>*]:break-inside-avoid">
              {data.popular.map((e) =>
                e.kind === "question" ? (
                  <QuestionCard key={`q${e.q.question.id}`} s={e.q} />
                ) : (
                  <FeedAnswerCard key={`a${e.answer.id}`} answer={e.answer} overlap={e.overlap} />
                ),
              )}
            </div>
          </>
        )}

        {data.fresh.length > 0 && (
          <>
            <SectionTitle title={copy.home.fresh} />
            {data.fresh.map((s) => (
              <FreshCard key={s.question.id} s={s} />
            ))}
          </>
        )}

        {data.results.length > 0 && (
          <>
            <SectionTitle title={copy.home.results} />
            {data.results.map((s) => (
              <ResultCard key={s.question.id} s={s} />
            ))}
          </>
        )}
      </div>

      <SiteFooter />
    </div>
  );
}
