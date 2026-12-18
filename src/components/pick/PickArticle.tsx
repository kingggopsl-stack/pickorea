import Link from "@/components/ui/Link";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { PickDetail } from "@/lib/data/types";
import { pct } from "@/lib/format";
import { pickDate, pickNext, pickTitle, segmentLabel } from "@/lib/picks";
import { ShareButton } from "@/components/share/ShareButton";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { TrackLink } from "@/components/ui/TrackLink";
import { TrackView } from "@/components/ui/TrackView";
import { PickCover } from "./PickCover";
import { PickLinks } from "./PickLinks";

const P = copy.pick;

/**
 * 코리아픽 상세 (v3): 커버 → 칩·제목·집계 기준 → 소개 → 순위 카드 → 의외의 선택 → 이어지는 질문 → 집계·제휴 고지.
 * 에디터 편은 참여자 순위가 아니라서 순위 숫자도 뺀다. preview = 관리자 미리보기 (조회 기록·공유 없음)
 */
export function PickArticle({ pick: p, preview = false }: { pick: PickDetail; preview?: boolean }) {
  const cat = p.question.category;
  const data = p.pick_type === "data";
  const date = pickDate(p.as_of);
  const total = p.sample_n ?? 0;
  const max = Math.max(1, ...p.items.map((i) => i.picked_n ?? 0));
  const hasAffiliate = p.items.some((i) => i.links.some((l) => l.kind === "affiliate"));
  const next = pickNext(p);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      {!preview && (
        <>
          <TrackView event="pick_view" params={{ slug: p.slug }} />
          <header className="flex h-14 items-center justify-between px-1">
            <Link href="/pick" aria-label={P.back} className="pk-icon-btn">
              <Icon name="back" size={22} />
            </Link>
            <span className="text-label !font-bold">{P.title}</span>
            <ShareButton path={`/pick/${p.slug}`} title={p.title} label={P.share} />
          </header>
        </>
      )}

      <article className="px-4">
        <PickCover url={p.cover_url} category={cat} className="h-[270px] rounded-[24px]" eager />
        <div className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-bold">
          <span className="inline-flex h-[26px] items-center rounded-pill border border-ink px-2.5">{P.themes[p.theme]}</span>
          <span className="inline-flex h-[26px] items-center rounded-pill border border-line px-2.5">{CATEGORIES[cat].name}</span>
          {p.is_sponsored && <span className="inline-flex h-[26px] items-center rounded-pill bg-ink px-2.5 text-on-ink">{P.sponsored}</span>}
        </div>
        <h1 className="mt-3 text-[26px] leading-[34px] font-extrabold tracking-[-0.03em]">
          {data ? P.by(segmentLabel(p.segment), total) : P.byEditor}
          <br />
          {pickTitle(p.title)}
        </h1>
        {p.subtitle && <p className="mt-2 text-body-lg">{p.subtitle}</p>}
        <p className="pk-num mt-2 text-caption text-ink-muted">{data ? P.basis(total, date ?? "") : date && P.asOf(date)}</p>
        {p.is_sponsored && p.sponsor_name && <p className="mt-1 text-caption text-ink-muted">{P.sponsoredBy(p.sponsor_name)}</p>}
        {/* 제휴 고지는 글 첫머리에도 보이게 둔다 */}
        {hasAffiliate && <p className="mt-1 text-caption text-ink-muted">{P.affiliateNote}</p>}
        {p.intro && <p className="mt-4 text-[15px] leading-6 whitespace-pre-line">{p.intro}</p>}

        <ol className="mt-[22px] flex flex-col gap-3">
          {p.items.map((it) => (
            <li key={it.rank} className="flex flex-col gap-3 rounded-lg border border-line bg-card p-5" data-testid="pick-item">
              <div className="flex items-end gap-3">
                {data && <b className="pk-num text-[56px] leading-[50px] font-extrabold tracking-[-0.04em]">{it.rank}</b>}
                <div className="min-w-0 flex-1">
                  <h2 className="text-[24px] leading-[30px] font-extrabold tracking-[-0.02em]">{it.headline}</h2>
                  {data && it.picked_n != null && (
                    <span className="pk-num text-caption !font-semibold text-ink-muted">{P.picked(it.picked_n, pct(it.picked_n, total))}</span>
                  )}
                </div>
              </div>
              {data && it.picked_n != null && (
                <span className="block h-1.5 overflow-hidden rounded-pill bg-card-sunken" aria-hidden="true">
                  <span className="block h-full rounded-pill bg-ink" style={{ width: `${(it.picked_n / max) * 100}%` }} />
                </span>
              )}
              {it.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image_url} alt="" loading="lazy" className="max-h-[260px] w-full rounded-[14px] object-cover" />
              )}
              {it.quote?.note && (
                <blockquote className="rounded-[14px] bg-paper px-3.5 py-3 text-[15px] leading-[22px]">
                  “{it.quote.note}”<small className="mt-1 block text-[12px] text-ink-muted">— {it.quote.nickname}</small>
                </blockquote>
              )}
              {it.body && <p className="text-[15px] leading-6 whitespace-pre-line">{it.body}</p>}
              <PickLinks links={it.links} slug={p.slug} rank={it.rank} />
            </li>
          ))}
        </ol>

        {p.surprise_items.length > 0 && (
          <section className="mt-7" aria-labelledby="pk-pick-surprise">
            <h2 id="pk-pick-surprise" className="text-title !font-extrabold">
              {P.surprises}
            </h2>
            <p className="mt-1 mb-2.5 text-caption text-ink-muted">{P.surprisesHint}</p>
            <ul className="flex flex-wrap gap-2">
              {p.surprise_items.map((s) => (
                <li key={s} className="inline-flex min-h-9 items-center rounded-pill border border-line bg-card px-3.5 text-[14px] font-semibold">
                  {s}
                </li>
              ))}
            </ul>
          </section>
        )}

        {next && (
          <section className={`${catClass(next.question.category)} mt-7 rounded-[24px] bg-cat-soft p-[22px]`} data-testid="pick-next">
            <p className="text-caption !font-bold">{P.nextLead}</p>
            <b className="mt-1.5 block text-[20px] leading-[27px] font-extrabold">
              {next.kind === "next" ? P.next(next.question.title) : P.nextSame(next.question.title)}
            </b>
            <TrackLink
              href={`/q/${next.question.id}?write=1`}
              event="pick_cta_click"
              params={{ slug: p.slug, question_id: next.question.id }}
              className="pk-btn pk-btn-primary pk-btn-block mt-3.5"
            >
              {P.cta}
            </TrackLink>
          </section>
        )}

        <p className="mt-[22px] border-t border-line pt-3.5 text-[12px] leading-[18px] text-ink-muted">{data ? P.noteData : P.noteEditor}</p>
      </article>
      {!preview && <SiteFooter />}
    </div>
  );
}
