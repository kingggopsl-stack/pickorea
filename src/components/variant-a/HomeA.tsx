import Link from "next/link";
import { copy } from "@/lib/copy";
import type { HomeData } from "@/lib/screens";
import { Wordmark } from "@/components/ui/Wordmark";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { OnboardingA } from "./OnboardingA";
import { FeatureCardA, FeedAnswerCardA, QuestionCardA, ResultCardA } from "./cards";

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between px-4 pt-7 pb-1">
      <h2 className="text-title">{title}</h2>
      {count != null && <span className="text-caption text-ink-muted">{count}개</span>}
    </div>
  );
}

/** S1 홈 (A안) */
export function HomeA({ data }: { data: HomeData }) {
  const { today } = data;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[960px] flex-col">
      <header className="flex h-14 items-center justify-between pr-2 pl-4">
        <h1>
          <Wordmark size={24} />
        </h1>
        <Link className="pk-icon-btn" href="/me" aria-label={copy.home.vault}>
          <Icon name="list" />
        </Link>
      </header>

      <div className="flex flex-col gap-3 px-4 pt-2 md:max-w-[480px]">
        <OnboardingA where="home" ctaHref={today ? `/q/${today.question.id}?write=1` : undefined} />

        {data.resultReady && (
          <Link
            href={`/q/${data.resultReady.question.id}/result`}
            className="flex items-center justify-between gap-3 rounded-lg border border-line bg-card px-5 py-4"
          >
            <span className="flex flex-col">
              <span className="text-label">{copy.home.resultReady}</span>
              <span className="text-caption text-ink-muted">{data.resultReady.question.title}</span>
            </span>
            <Icon name="back" className="rotate-180 text-ink-muted" />
          </Link>
        )}

        {today ? (
          <section aria-label={copy.home.today}>
            <FeatureCardA s={today} />
          </section>
        ) : (
          <p className="py-10 text-body text-ink-muted">{copy.home.empty}</p>
        )}
      </div>

      {data.popular.length > 0 && (
        <>
          <SectionTitle title={copy.home.popular} />
          <div className="pk-feed pk-feed-narrow !max-w-none pt-2 md:columns-3">
            {data.popular.map((e) =>
              e.kind === "question" ? (
                <QuestionCardA key={`q${e.q.question.id}`} s={e.q} />
              ) : (
                <FeedAnswerCardA key={`a${e.answer.id}`} answer={e.answer} question={e.question} overlap={e.overlap} />
              ),
            )}
          </div>
        </>
      )}

      {data.fresh.length > 0 && (
        <>
          <SectionTitle title={copy.home.fresh} count={data.fresh.length} />
          <div className="pk-feed pk-feed-narrow !max-w-none pt-2 md:columns-3">
            {data.fresh.map((s) => (
              <QuestionCardA key={s.question.id} s={s} />
            ))}
          </div>
        </>
      )}

      {data.results.length > 0 && (
        <>
          <SectionTitle title={copy.home.results} count={data.results.length} />
          <div className="pk-feed pk-feed-narrow !max-w-none pt-2 md:columns-3">
            {data.results.map((s) => (
              <ResultCardA key={s.question.id} s={s} />
            ))}
          </div>
        </>
      )}

      <SiteFooter />
    </div>
  );
}
