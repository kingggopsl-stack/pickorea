"use client";

import Link from "@/components/ui/Link";
import { CATEGORIES } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { PickCard } from "@/lib/data/types";
import { pickByline, pickDate, pickTitle } from "@/lib/picks";
import { pickHref, PICK_THEMES, type PickState } from "@/lib/subnav";
import { useSubnavState } from "@/hooks/useSubnavState";
import { SubnavChips } from "@/components/ui/SubnavChips";
import { PickCover } from "./PickCover";

const P = copy.pick;
const join = (...parts: (string | null | false | undefined)[]) => parts.filter(Boolean).join(" · ");

/** 코리아픽 목록 (v3): 제목·설명 → 유형 칩 → 가장 최근 편 큰 카드 → 지난 코리아픽 */
export function PickList({ picks, initial }: { picks: PickCard[]; initial: PickState }) {
  const [st, setSt] = useSubnavState("pick", initial, pickHref);
  const shown = picks.filter((p) => st.theme === "all" || p.theme === st.theme);
  const [lead, ...rest] = shown;
  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <header className="px-4 pt-5 pb-3">
        <h1 className="text-[30px] leading-9 font-extrabold tracking-[-0.03em]">{P.title}</h1>
        <p className="mt-1.5 text-[14px] leading-[21px] text-ink-muted">
          {P.lead[0]}
          <br />
          {P.lead[1]}
        </p>
      </header>

      {picks.length === 0 ? (
        <div className="mx-4 mt-1 flex flex-col items-start gap-2 rounded-lg border border-line bg-card p-6" data-testid="pick-empty">
          <p className="text-title">{P.empty}</p>
          <p className="text-body text-ink-muted">{P.emptySub}</p>
          <Link className="pk-btn pk-btn-primary pk-btn-sm mt-2" href="/c/all">
            {P.emptyCta}
          </Link>
        </div>
      ) : (
        <>
          <SubnavChips
            tab="pick"
            label={P.chipsLabel}
            items={(["all", ...PICK_THEMES] as const).map((id) => ({ id, label: P.themes[id] }))}
            selected={st.theme}
            onSelect={(theme) => setSt({ theme })}
          />
          {lead ? <LeadCard pick={lead} latest={lead === picks[0]} /> : <p className="mx-4 my-6 text-center text-[14px] text-ink-muted">{P.emptyTheme}</p>}
          {rest.length > 0 && (
            <>
              <h2 className="mx-4 mt-7 mb-2.5 text-title !font-extrabold">{P.past}</h2>
              <ul className="flex flex-col gap-2.5 px-4" data-testid="pick-past">
                {rest.map((p) => (
                  <li key={p.id}>
                    <PastCard pick={p} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

function LeadCard({ pick: p, latest }: { pick: PickCard; latest: boolean }) {
  const cat = p.question.category;
  return (
    <Link href={`/pick/${p.slug}`} className="mx-4 mt-3.5 block overflow-hidden rounded-[24px] border border-line bg-card" data-testid="pick-lead">
      <span className="relative block">
        <PickCover url={p.cover_url} category={cat} className="h-[250px]" eager />
        <span className="absolute top-3.5 left-3.5 flex gap-1.5">
          {latest && <span className="inline-flex h-[26px] items-center rounded-pill bg-ink px-2.5 text-[12px] font-bold text-on-ink">{P.latest}</span>}
          {p.is_sponsored && <span className="inline-flex h-[26px] items-center rounded-pill bg-card px-2.5 text-[12px] font-bold">{P.sponsored}</span>}
        </span>
      </span>
      <span className="flex flex-col gap-2 px-5 pt-[18px] pb-5">
        <span className="text-[12px] font-bold">{join(P.themes[p.theme], CATEGORIES[cat].name)}</span>
        <b className="text-[22px] leading-[30px] font-extrabold tracking-[-0.02em]">{pickTitle(p.title)}</b>
        <span className="pk-num text-caption text-ink-muted">{join(pickByline(p), p.as_of && P.asOf(pickDate(p.as_of)!))}</span>
        <span className="mt-1 grid grid-cols-3 gap-2 border-t border-card-sunken pt-3">
          {p.items.slice(0, 3).map((it) => (
            <span key={it.rank} className="min-w-0">
              {p.pick_type === "data" && <b className="pk-num block text-[20px] leading-7 font-extrabold">{it.rank}</b>}
              <span className="block text-[14px] leading-5 font-bold">{it.headline}</span>
            </span>
          ))}
        </span>
      </span>
    </Link>
  );
}

function PastCard({ pick: p }: { pick: PickCard }) {
  return (
    <Link href={`/pick/${p.slug}`} className="grid grid-cols-[96px_1fr] items-center gap-3.5 rounded-lg border border-line bg-card p-2.5">
      <PickCover url={p.cover_url} category={p.question.category} className="h-24 w-24 rounded-[14px]" />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-1.5 text-[11px] font-bold">
          {P.themes[p.theme]}
          {p.is_sponsored && <span className="inline-flex h-5 items-center rounded-pill border border-ink px-1.5">{P.sponsored}</span>}
        </span>
        <b className="text-[16px] leading-[22px] font-extrabold">{pickTitle(p.title)}</b>
        <span className="pk-num text-[12px] leading-4 text-ink-muted">{join(pickByline(p), pickDate(p.as_of), p.pick_type === "data" && p.items[0] && P.first(p.items[0].headline))}</span>
      </span>
    </Link>
  );
}
