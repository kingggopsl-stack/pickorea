"use client";

import Link from "@/components/ui/Link";
import { useEffect, useState } from "react";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import { markSeen, readSeen, unseenIds } from "@/lib/resultsSeen";
import type { TasteSummary } from "@/lib/taste";
import { ME_TABS, meHref, type MeState, type MeTab } from "@/lib/subnav";
import { useSubnavState } from "@/hooks/useSubnavState";
import { SubnavChips } from "@/components/ui/SubnavChips";
import { Picky } from "@/components/about/Characters";
import { VaultLists, type VaultCard } from "./VaultLists";

const M = copy.subnav.me;
const T = copy.taste;

/** 내 페이지 칩 3개: 내 리스트(옛 보관함) · 내 질문(S9 전 빈 화면) · 취향 요약 */
export function MeView({
  initial,
  listCount,
  cards,
  readyIds,
  taste,
  profile,
  unanswered,
}: {
  initial: MeState;
  listCount: number;
  cards: VaultCard[];
  readyIds: number[];
  taste: TasteSummary;
  profile: React.ReactNode;
  unanswered: React.ReactNode;
}) {
  const [st, setSt] = useSubnavState("me", initial, meHref);
  // 내 리스트를 열면 새 결과를 본 것으로 저장한다 (하단 탭 빨간 점이 꺼진다). 이 화면에서는 표시가 남는다
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());
  const onList = st.tab === "list";
  useEffect(() => {
    if (!onList) return;
    const unseen = unseenIds(readyIds, readSeen());
    if (unseen.length > 0) setFresh((prev) => new Set([...prev, ...unseen]));
    markSeen(readyIds);
  }, [onList, readyIds]);
  return (
    <>
      <SubnavChips
        tab="me"
        label={M.chipsLabel}
        items={ME_TABS.map((id) => ({ id, label: M.tabs[id], badge: id === "list" ? listCount : undefined }))}
        selected={st.tab}
        onSelect={(tab: MeTab) => setSt({ ...st, tab })}
      />
      <div className="flex flex-col gap-3 px-4 pt-3" role="tabpanel" aria-label={M.tabs[st.tab]}>
        {st.tab === "list" && (
          <>
            {profile}
            <h2 className="mt-3 text-title">{copy.vault.myLists}</h2>
            {cards.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-5">
                <p className="text-body text-ink-muted">{copy.vault.empty}</p>
                <Link className="pk-btn pk-btn-primary pk-btn-sm" href="/">
                  {copy.vault.goQuestions}
                </Link>
              </div>
            ) : (
              <VaultLists cards={cards} filter={st.s} sort={st.sort} fresh={fresh} onChange={(n) => setSt({ ...st, ...n })} />
            )}
            {unanswered}
          </>
        )}
        {st.tab === "questions" && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <Picky size={56} label={null} />
            <p className="text-body text-ink-muted">{M.questionsSoon}</p>
          </div>
        )}
        {st.tab === "taste" && <Taste taste={taste} />}
      </div>
    </>
  );
}

function Taste({ taste }: { taste: TasteSummary }) {
  if (taste.answered === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-6">
        <p className="text-title">{T.empty}</p>
        <Link className="pk-btn pk-btn-primary pk-btn-sm" href="/">
          {T.cta}
        </Link>
      </div>
    );
  }
  // 계산할 수 없는 숫자(평균 순위: 순위 있는 항목이 없음)는 그 카드만 뺀다
  const stats: [string, string][] = [
    [T.answered, fmt(taste.answered)],
    [T.maxOverlap, T.people(taste.maxOverlap)],
    [T.alone, T.items(taste.alone)],
    ...(taste.avgRank != null ? ([[T.avgRank, T.rank(taste.avgRank)]] as [string, string][]) : []),
  ];
  const max = Math.max(1, ...taste.byCategory.map((c) => c.count));
  return (
    <>
      <dl className="grid grid-cols-2 gap-3" data-testid="taste-stats">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse rounded-lg border border-line bg-card p-5">
            <dt className="text-caption text-ink-muted">{label}</dt>
            <dd className="pk-num text-[32px] leading-10 font-extrabold tracking-[-0.02em]">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="rounded-lg border border-line bg-card p-5" aria-labelledby="pk-taste-cats">
        <h2 id="pk-taste-cats" className="text-title">
          {T.categories}
        </h2>
        <ul className="mt-2">
          {taste.byCategory.map((c) => (
            <li key={c.id}>
              <Link href={`/c/${c.id}`} className={`${catClass(c.id)} grid min-h-11 grid-cols-[112px_1fr_24px] items-center gap-3 text-[14px]`}>
                <span className="truncate">{CATEGORIES[c.id].name}</span>
                <span className="h-2.5 overflow-hidden rounded-pill bg-card-sunken" aria-hidden="true">
                  <span className="block h-full rounded-pill bg-ink" style={{ width: `${(c.count / max) * 100}%` }} />
                </span>
                <b className="pk-num text-right">{c.count}</b>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-caption text-ink-muted">{T.barHint}</p>
      </section>
    </>
  );
}
