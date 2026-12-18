"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/ui/Link";
import { catClass, CATEGORIES } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import { track } from "@/lib/analytics";
import type { HotEntry, HotTab } from "@/lib/screens";
import { CategoryShape } from "@/components/ui/CategoryShape";

/** 캐러셀 레일: 몇 번째 카드까지 넘겼는지 한 번씩 기록 (carousel_swipe) */
export function CarouselRail({ children, count }: { children: React.ReactNode; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      const first = el.firstElementChild as HTMLElement | null;
      if (!first) return;
      const idx = Math.round(el.scrollLeft / (first.offsetWidth + 12)) + 1;
      if (idx > seen.current && idx > 1) {
        seen.current = idx;
        track("carousel_swipe", { to: Math.min(idx, count) });
      }
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [count]);
  return (
    <div ref={ref} className="pk-rail" role="region" aria-label="오늘의 질문과 추천 질문">
      {children}
    </div>
  );
}

const TABS: HotTab[] = ["all", "memory", "food", "daily", "shop", "hobby"];

/** Q-01b 지금 인기: 카테고리 탭 → 1위 큰 카드 → 2~5위 흰 판 → 모두 보기 */
export function HotSection({ hot }: { hot: Record<HotTab, HotEntry[]> }) {
  const [tab, setTab] = useState<HotTab>("all");
  const list = hot[tab];
  const [hero, ...rest] = list;
  const pick = (t: HotTab) => {
    setTab(t);
    track("hot_tab_click", { category: t });
  };
  return (
    <>
      <div role="tablist" aria-label="카테고리" className="pk-rail !gap-2 pb-3">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} className="pk-pill-tab" onClick={() => pick(t)}>
            {copy.home.hotTabs[t]}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex flex-col gap-2.5 px-4">
        {!hero ? (
          <p className="rounded-lg border border-line bg-card p-5 text-body text-ink-muted">{copy.home.hotEmpty}</p>
        ) : (
          <>
            <Link
              href={`/q/${hero.s.question.id}`}
              onClick={() => track("hot_click", { rank: 1, question_id: hero.s.question.id, category: tab })}
              className={`${catClass(hero.s.question.category)} relative block overflow-hidden rounded-[24px] bg-cat-soft p-5`}
            >
              <div className="relative z-[1] flex items-center justify-between">
                <span className="inline-flex h-[26px] items-center gap-1.5 rounded-pill bg-ink px-2.5 text-[12px] font-bold text-on-ink">
                  <i className="pk-live !h-1.5 !w-1.5" aria-hidden="true" />
                  {copy.home.hotLive}
                </span>
                <span className="mr-16 text-caption !font-bold">{CATEGORIES[hero.s.question.category].name}</span>
              </div>
              <div className="relative z-[1] mt-3.5 flex items-end gap-3">
                <b className="pk-num text-[72px] leading-[60px] font-extrabold tracking-[-0.05em]">1</b>
                <h3 className="flex-1 text-[20px] leading-[27px] font-extrabold tracking-[-0.02em]">{hero.s.question.title}</h3>
              </div>
              <div className="relative z-[1] mt-3.5 flex items-baseline justify-between gap-3 border-t border-ink/15 pt-3">
                <span className="min-w-0 truncate text-caption text-ink-muted">
                  {hero.s.top[0] ? (
                    <>
                      {copy.home.hotTopAnswer} <b className="text-ink">{hero.s.top[0].display_name}</b>
                    </>
                  ) : (
                    copy.home.hotCollecting
                  )}
                </span>
                <span className="pk-num flex-none text-[15px] font-extrabold">
                  {copy.result.people(hero.s.count)}
                  {hero.today > 0 && <span className="ml-1 text-[12px] font-bold text-ink-muted">{copy.home.plusToday(hero.today)}</span>}
                </span>
              </div>
              <CategoryShape category={hero.s.question.category} className="absolute -top-[18px] -right-[18px] h-24 w-24 fill-cat opacity-90" />
            </Link>
            {rest.length > 0 && (
              <ol className="rounded-lg border border-line bg-card px-4 py-1">
                {rest.map((e, i) => (
                  <li key={e.s.question.id} className={i ? "border-t border-card-sunken" : ""}>
                    <Link
                      href={`/q/${e.s.question.id}`}
                      onClick={() => track("hot_click", { rank: i + 2, question_id: e.s.question.id, category: tab })}
                      className={`${catClass(e.s.question.category)} flex items-center gap-3 py-3.5`}
                    >
                      <b className="pk-num w-6 flex-none text-[22px] font-extrabold">{i + 2}</b>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] leading-[22px] font-bold">{e.s.question.title}</span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-muted">
                          <i className="h-2 w-2 rounded-pill bg-cat" aria-hidden="true" />
                          {CATEGORIES[e.s.question.category].name}
                        </span>
                      </span>
                      <span className="flex-none text-right">
                        <b className="pk-num block text-[15px] font-extrabold">{fmt(e.s.count)}</b>
                        {e.today > 0 && <span className="pk-num text-[11px] font-bold text-ink-muted">{copy.home.plusToday(e.today)}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
        <Link
          href={`/c/${tab}`}
          className="pk-btn pk-btn-outline pk-btn-block !h-11 !text-[14px] !font-bold"
        >
          {tab === "all" ? copy.home.hotMoreAll : copy.home.hotMore(copy.home.hotTabs[tab])}
        </Link>
      </div>
    </>
  );
}

/** Q-08 실시간 참여 줄 (보일 때 live_line_view 1번) */
export function LiveLine({ active, today }: { active: number | null; today: number | null }) {
  useEffect(() => {
    track("live_line_view", { active: active ?? 0 });
  }, [active]);
  return (
    <p className="mt-2.5 flex items-center gap-2 text-caption !font-semibold">
      <i className="pk-live" aria-hidden="true" />
      {active != null && active >= 10 ? (
        <span>
          지금 <b>{copy.home.liveMany(active)}</b>이 고르는 중
          {today != null && today > 0 && <span className="font-medium text-ink-muted"> · {copy.home.liveToday(today)}</span>}
        </span>
      ) : (
        <span>{copy.home.liveFew}</span>
      )}
    </p>
  );
}
