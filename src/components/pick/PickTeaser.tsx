import { catClass, CATEGORIES } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { PickCard } from "@/lib/data/types";
import { pickByline, pickTitle } from "@/lib/picks";
import { TrackLink } from "@/components/ui/TrackLink";
import { PickCover } from "./PickCover";

/** 홈 코리아픽 매거진 카드 (262px): 커버 → 카테고리 → 제목 → 참여자 n명 → 1위 */
export function PickTeaser({ pick, index }: { pick: PickCard; index: number }) {
  const cat = pick.question.category;
  return (
    <TrackLink
      href={`/pick/${pick.slug}`}
      event="home_pick_click"
      params={{ slug: pick.slug, index }}
      className={`${catClass(cat)} flex w-[262px] flex-col overflow-hidden rounded-lg border border-line bg-card`}
    >
      <span className="relative block">
        <PickCover url={pick.cover_url} category={cat} className="h-[146px]" />
        <span className="absolute top-3 left-3 flex gap-1.5">
          <span className="inline-flex h-6 items-center rounded-pill bg-card px-2.5 text-micro !font-extrabold">{copy.pick.themes[pick.theme]}</span>
          {pick.is_sponsored && <span className="inline-flex h-6 items-center rounded-pill bg-ink px-2.5 text-micro !font-bold text-on-ink">{copy.pick.sponsored}</span>}
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4">
        <span className="flex items-center gap-1.5 text-[12px] font-bold">
          <i className="h-2 w-2 rounded-pill bg-cat" aria-hidden="true" />
          {CATEGORIES[cat].name}
        </span>
        <b className="text-[17px] leading-6 font-extrabold tracking-[-0.02em]">{pickTitle(pick.title)}</b>
        <span className="pk-num text-[12px] text-ink-muted">{pickByline(pick)}</span>
        {pick.items[0] && (
          <span className="mt-auto flex items-baseline gap-2 border-t border-card-sunken pt-2.5">
            {pick.pick_type === "data" && <b className="pk-num text-[22px] font-extrabold">1</b>}
            <b className="min-w-0 truncate text-[15px] font-bold">{pick.items[0].headline}</b>
          </span>
        )}
      </span>
    </TrackLink>
  );
}
