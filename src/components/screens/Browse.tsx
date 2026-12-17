"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { BrowseData, ClosedData } from "@/lib/screens";
import {
  browseHref,
  BROWSE_SORTS,
  BROWSE_STATUS,
  closedHref,
  CLOSED_SORTS,
  type BrowseSort,
  type BrowseState,
  type BrowseStatus,
  type ClosedState,
} from "@/lib/subnav";
import { useSubnavState } from "@/hooks/useSubnavState";
import { SubnavChips } from "@/components/ui/SubnavChips";
import { SubnavLine } from "@/components/ui/SubnavLine";
import { TrackView } from "@/components/ui/TrackView";
import { ListQuestionCard, ResultListCard } from "./cards";

const B = copy.subnav.browse;
const time = (iso: string) => new Date(iso).getTime();

/** 제목 → 칩 [전체 · 카테고리 5] (진행 중·결과 나옴 공통) */
function BrowseHead({ c, onSelect }: { c: CategoryId | "all"; onSelect: (c: CategoryId | "all") => void }) {
  return (
    <>
      <header className="flex h-14 items-center px-4">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{B.title}</h1>
      </header>
      <SubnavChips
        tab="browse"
        label={B.chipsLabel}
        items={[{ id: "all" as const, label: copy.subnav.all }, ...CATEGORY_IDS.map((id) => ({ id, label: CATEGORIES[id].name, cat: id }))]}
        selected={c}
        onSelect={onSelect}
      />
    </>
  );
}

/** 칩 아래 왼쪽: 진행 중 n · 결과 나옴. 바꾸면 그 목록만 서버에서 읽는다 (카테고리는 그대로) */
function useStatusGroup(status: BrowseStatus, c: CategoryId | "all", count: number) {
  const router = useRouter();
  return {
    label: B.statusLabel,
    options: BROWSE_STATUS.map((id) => ({ id, label: id === status ? B.statusCount(B.status[id], count) : B.status[id] })),
    selected: status,
    onSelect: (next: BrowseStatus) => router.push(next === "closed" ? closedHref({ c, sort: "new" }) : browseHref({ c, sort: "hot" }), { scroll: false }),
  };
}

/** S8 둘러보기 (v3): 칩 → 진행 중 n · 결과 나옴 / 인기 · 새 질문 · 마감 임박 → 질문 카드. 칩을 바꾸면 목록만 바뀐다 */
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
  const status = useStatusGroup("open", st.c, shown.length);

  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <TrackView event="list_view" params={{ category: initial.c, sort: initial.sort, status: "open" }} />
      <BrowseHead c={st.c} onSelect={(c) => setSt({ ...st, c })} />
      <SubnavLine
        tab="browse"
        left={status}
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

/** 둘러보기 › 결과 나옴 (v3, 옛 결과 탭): 마감된 질문의 1위와 내 항목 순위 */
export function BrowseClosed({ data, initial }: { data: ClosedData; initial: ClosedState }) {
  const [st, setSt] = useSubnavState("browse", initial, closedHref);
  const shown = useMemo(() => {
    const list = data.items.filter((r) => st.c === "all" || r.question.category === st.c);
    return st.sort === "popular" ? [...list].sort((a, b) => b.count - a.count) : list;
  }, [data.items, st]);
  const status = useStatusGroup("closed", st.c, shown.length);

  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <TrackView event="list_view" params={{ category: initial.c, sort: initial.sort, status: "closed" }} />
      <BrowseHead c={st.c} onSelect={(c) => setSt({ ...st, c })} />
      <SubnavLine
        tab="browse"
        left={status}
        right={{
          label: B.sortLabel,
          options: CLOSED_SORTS.map((id) => ({ id, label: B.closedSorts[id] })),
          selected: st.sort,
          onSelect: (sort) => setSt({ ...st, sort }),
        }}
      />
      {shown.length > 0 ? (
        <ul className="flex flex-col gap-3 px-4 pt-3" data-testid="closed-list">
          {shown.map((r) => (
            <li key={r.question.id}>
              <ResultListCard card={r} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mx-4 mt-3 rounded-lg border border-line bg-card p-6 text-title">{st.c === "all" ? B.closedEmpty : B.closedEmptyCategory}</p>
      )}
    </div>
  );
}
