import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy, SLOGAN } from "@/lib/copy";
import { fmt, mmdd } from "@/lib/format";
import type { HomeData } from "@/lib/screens";
import { Wordmark } from "@/components/ui/Wordmark";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { TrackLink } from "@/components/ui/TrackLink";
import { HelpOnboarding } from "./Onboarding";
import { CarouselCard, ResultRailCard } from "./cards";
import { CarouselRail, HotSection, LiveLine } from "./HomeParts";

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mx-4 mt-9 mb-3 flex items-baseline justify-between">
      <h2 className="text-[20px] leading-7 font-extrabold tracking-[-0.02em]">{title}</h2>
      {hint && <span className="text-caption text-ink-muted">{hint}</span>}
    </div>
  );
}

/** S1 홈 (v2.3): 슬로건 + 실시간 줄 → 캐러셀 → 결과 알림 → 지금 인기(카테고리 탭) → 결과 나온 질문 → 많이 찾는 키워드 */
export function Home({ data }: { data: HomeData }) {
  const { carousel, resultReady } = data;
  const todayQ = carousel[0]?.s.question;
  const [s1, s2] = SLOGAN.split(" 모이는 ");
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <header className="flex h-14 items-center justify-between pr-2 pl-4">
        <Link href="/" aria-label="pickorea 홈">
          <Wordmark size={22} />
        </Link>
        <div className="flex">
          <HelpOnboarding ctaHref={todayQ ? `/q/${todayQ.id}?write=1` : undefined} />
          <Link className="pk-icon-btn" href="/me" aria-label={copy.home.vault}>
            <Icon name="box" size={22} />
          </Link>
        </div>
      </header>

      <div className="px-4 pt-1">
        <h1 className="text-[26px] leading-8 font-extrabold tracking-[-0.03em]">
          {s1}
          <br />
          모이는 {s2}
        </h1>
        <LiveLine active={data.live?.active1h ?? null} today={data.live?.answersToday ?? null} />
      </div>

      <div className="mx-4 mt-5 mb-2.5 flex items-baseline justify-between">
        <span className="text-label !font-extrabold">{copy.home.today}</span>
        {carousel.length > 1 && <span className="text-caption text-ink-muted">{copy.home.swipeHint}</span>}
      </div>
      {carousel.length > 0 ? (
        <CarouselRail count={carousel.length}>
          {carousel.map((c, i) => (
            <CarouselCard key={c.s.question.id} slot={c.slot} s={c.s} index={i + 1} />
          ))}
        </CarouselRail>
      ) : (
        <p className="mx-4 rounded-lg border border-line bg-card p-5 text-body text-ink-muted">{copy.home.empty}</p>
      )}

      {resultReady && (
        <Link
          href={`/q/${resultReady.question.id}/result`}
          className="mx-4 mt-3 flex items-center gap-3 rounded-lg border border-line bg-card px-4 py-3.5"
        >
          <span
            className={`${catClass(resultReady.question.category)} pk-num inline-flex h-10 w-10 flex-none items-center justify-center rounded-md bg-cat-soft text-label !font-extrabold`}
            aria-hidden="true"
          >
            {mmdd(resultReady.question.closes_at).slice(3)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="flex items-center gap-1.5 text-[14px] font-bold">
              <i className="h-2 w-2 flex-none rounded-pill bg-pick" aria-hidden="true" />
              {copy.home.resultReady}
            </b>
            <span className="truncate text-caption text-ink-muted">
              {resultReady.question.title} · 답변 {fmt(resultReady.count)}개
            </span>
          </span>
          <Icon name="back" className="h-5 w-5 rotate-180 text-ink-muted" />
        </Link>
      )}

      <SectionTitle title={copy.home.popular} hint={copy.home.popularHint} />
      <HotSection hot={data.hot} />

      {data.results.length > 0 && (
        <>
          <SectionTitle title={copy.home.results} hint={copy.home.resultsHint} />
          <div className="pk-rail">
            {data.results.map((s) => (
              <ResultRailCard key={s.question.id} s={s} />
            ))}
          </div>
        </>
      )}

      {data.keywords.length > 0 && (
        <>
          <SectionTitle title={copy.home.keywords} hint={copy.home.keywordsHint} />
          <ul className="flex flex-wrap gap-2 px-4">
            {data.keywords.map((k, i) => (
              <li key={k.slug}>
                <TrackLink href={`/t/${k.slug}`} event="keyword_click" params={{ topic: k.slug, rank: i + 1 }} className={`pk-tag ${i < 3 ? "is-top" : ""}`}>
                  #{k.name}
                </TrackLink>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-12">
        <SiteFooter />
      </div>
    </div>
  );
}
