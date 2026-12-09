"use client";

import { useMemo } from "react";
import { CATEGORIES, CATEGORY_IDS } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { BrowseData } from "@/lib/screens";
import { browseHref, BROWSE_SORTS, type BrowseSort, type BrowseState } from "@/lib/subnav";
import { useSubnavState } from "@/hooks/useSubnavState";
import { SubnavChips } from "@/components/ui/SubnavChips";
import { SubnavLine } from "@/components/ui/SubnavLine";
import { TrackView } from "@/components/ui/TrackView";
import { ListQuestionCard } from "./cards";

const B = copy.subnav.browse;
const time = (iso: string) => new Date(iso).getTime();

/** S8 둘러보기 (v2.4): 제목 → 칩 [전체 · 카테고리 5] → 열린 질문 n개 / 인기 · 새 질문 · 마감 임박 → 질문 카드. 칩을 바꾸면 목록만 바뀐다 */
export function Browse({ data, initial }: { data: BrowseData; initial: BrowseState }) {
  const [st, setSt] = useSubnavState("browse", initial, browseHref);
  const shown = useMemo(() => {
    const list = data.items.filter((e) => st.c === "all" || e.s.question.category === st.c);
    const by: Record<BrowseSort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      hot: (a, b) => b.recent48 - a.recent48 || b.s.count - a.s.count,
      new: (a, b) => time(b.s.question.opens_at) - time(a.s.question.opens_at),
      closing: (a, b) => time(a.s.question.closes_at) - time(b.s.question.closes_at),
    };
    return [...list].sort(by[st.sort]);
  }, [data.items, st]);

  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <TrackView event="list_view" params={{ category: initial.c, sort: initial.sort }} />
      <header className="flex h-14 items-center px-4">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{B.title}</h1>
      </header>
      <SubnavChips
        tab="browse"
        label={B.chipsLabel}
        items={[{ id: "all" as const, label: copy.subnav.all }, ...CATEGORY_IDS.map((c) => ({ id: c, label: CATEGORIES[c].name, cat: c }))]}
        selected={st.c}
        onSelect={(c) => setSt({ ...st, c })}
      />
      <SubnavLine
        tab="browse"
        count={B.count(shown.length)}
        right={{
          label: B.sortLabel,
          options: BROWSE_SORTS.map((id) => ({ id, label: B.sorts[id] })),
          selected: st.sort,
          onSelect: (sort) => setSt({ ...st, sort }),
        }}
      />
      {shown.length > 0 ? (
        <ul className="flex flex-col gap-3 px-4 pt-3" data-testid="browse-list">
          {shown.map((e) => (
            <li key={e.s.question.id}>
              <ListQuestionCard s={e.s} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mx-4 mt-3 rounded-lg border border-line bg-card p-6 text-title">{B.empty}</p>
      )}
    </div>
  );
}
