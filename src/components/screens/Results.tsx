"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, CATEGORY_IDS, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
import { markSeen, readSeen, unseenIds } from "@/lib/resultsSeen";
import type { ResultCard, ResultsData } from "@/lib/screens";
import { RESULT_SORTS, resultsHref, type ResultFilter, type ResultsState } from "@/lib/subnav";
import { useSubnavState } from "@/hooks/useSubnavState";
import { SubnavChips } from "@/components/ui/SubnavChips";
import { SubnavLine } from "@/components/ui/SubnavLine";

const DAY = 86400_000;
const R = copy.subnav.results;

/**
 * S10 결과 (v2.4): 제목 → 칩 [내가 답한 n · 전체 · 카테고리 5] → 결과 나온 질문 n개 / 최신 · 참여 많은 → 결과 카드.
 * n = 안 본 새 결과 수 (하단 메뉴 빨간 점과 같은 판정·데이터). 열면 내 결과를 본 것으로 저장한다.
 */
export function Results({ data, initial }: { data: ResultsData; initial: ResultsState }) {
  const [st, setSt] = useSubnavState("results", initial, resultsHref);
  // 새 결과는 열 때 한 번 계산하고, 바로 본 것으로 저장한다 (배지는 이 화면에서는 남는다)
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  useEffect(() => {
    const unseen = unseenIds(data.myReadyIds, readSeen());
    setFresh(new Set(unseen));
    markSeen(data.myReadyIds);
    track("result_tab_view", { chip: initial.f, new_count: unseen.length });
  }, [data.myReadyIds, initial.f]);
  const newCount = fresh.size;

  const shown = useMemo(() => {
    const list = st.f === "mine" ? data.mine : st.f === "all" ? data.all : data.all.filter((c) => c.question.category === st.f);
    return st.sort === "popular" ? [...list].sort((a, b) => b.count - a.count) : list;
  }, [data, st]);

  const select = (f: ResultFilter) => {
    setSt({ ...st, f });
    track("result_tab_view", { chip: f, new_count: newCount });
  };

  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <header className="flex h-14 items-center px-4">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{copy.results.title}</h1>
      </header>
      <SubnavChips
        tab="results"
        label={R.chipsLabel}
        items={[
          { id: "mine" as ResultFilter, label: R.mine, badge: newCount, badgeLabel: R.newLabel(newCount) },
          { id: "all" as ResultFilter, label: copy.subnav.all },
          ...CATEGORY_IDS.map((c) => ({ id: c as ResultFilter, label: CATEGORIES[c].name, cat: c })),
        ]}
        selected={st.f}
        onSelect={select}
      />
      <SubnavLine
        tab="results"
        count={R.count(shown.length)}
        right={{
          label: R.sortLabel,
          options: RESULT_SORTS.map((id) => ({ id, label: R.sorts[id] })),
          selected: st.sort,
          onSelect: (sort) => setSt({ ...st, sort }),
        }}
      />

      {shown.length > 0 ? (
        <ul className="flex flex-col gap-3 px-4 pt-3">
          {shown.map((c) => (
            <li key={c.question.id}>
              <ResultListCard card={c} fresh={fresh.has(c.question.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-4 mt-3 flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-6">
          <p className="text-title">{st.f === "mine" ? copy.results.emptyMine : st.f === "all" ? copy.results.emptyAll : R.emptyCategory}</p>
          {st.f === "mine" && (
            <button type="button" className="pk-btn pk-btn-primary pk-btn-sm" onClick={() => select("all")}>
              {copy.results.seeAll}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ResultListCard({ card, fresh }: { card: ResultCard; fresh: boolean }) {
  const q = card.question;
  const days = Math.max(0, Math.floor((Date.now() - new Date(q.closes_at).getTime()) / DAY));
  return (
    <Link href={`/q/${q.id}/result`} className={`${catClass(q.category)} block overflow-hidden rounded-lg border border-line bg-card`} data-testid="result-card">
      <span className="flex items-center justify-between bg-cat-soft px-5 py-3 text-[12px] font-bold">
        {CATEGORIES[q.category].name}
        {fresh ? (
          <span className="rounded-pill bg-card px-2 py-0.5 text-pick-text">{copy.results.ready}</span>
        ) : (
          <span className="font-semibold text-ink-muted">{copy.results.closedAgo(days)}</span>
        )}
      </span>
      <span className="flex flex-col gap-2 px-5 pt-4 pb-5">
        <b className="text-[17px] leading-6 font-bold">{q.title}</b>
        <span className="flex items-baseline gap-2">
          <b className="pk-num text-[40px] leading-[40px] font-extrabold">1</b>
          <b className="min-w-0 flex-1 truncate text-[18px] leading-6 font-extrabold">{card.first.display_name}</b>
          <span className="pk-num flex-none text-caption text-ink-muted">{copy.results.ofTotal(card.count, card.first.mentions)}</span>
        </span>
        {card.mine && card.mine.length > 0 && (
          <span className="text-caption text-ink-muted">
            {copy.results.myItems}
            {card.mine.map((m) => (m.rank == null ? copy.results.itemAlone(m.name) : copy.results.itemRank(m.name, m.rank))).join(" · ")}
          </span>
        )}
      </span>
    </Link>
  );
}
