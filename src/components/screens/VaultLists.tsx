"use client";

import Link from "@/components/ui/Link";
import { copy } from "@/lib/copy";
import { LIST_FILTERS, LIST_SORTS, type ListFilter, type ListSort } from "@/lib/subnav";
import { SubnavLine } from "@/components/ui/SubnavLine";
import { ListMenu } from "@/components/answer/ListMenu";

export type VaultCard = {
  id: string;
  questionId: number;
  catClass: string;
  catName: string;
  title: string;
  open: boolean;
  /** "진행 중 · 3일 남음" / "결과 나옴" / 숨김·확인 중 */
  status: string;
  closesAt: number;
  createdAt: number;
  meta: string;
  shared: number;
  items: { key: number; name: string; rank: string; first: boolean; count: string }[];
};

/** P-01 내 리스트 (v2.4): 상태(전체·진행 중·결과 나옴)·정렬은 칩 아래 작은 글자 줄 → 리스트 카드(표) */
export function VaultLists({
  cards,
  filter: f,
  sort: s,
  fresh,
  onChange,
}: {
  cards: VaultCard[];
  filter: ListFilter;
  sort: ListSort;
  /** 처음 보는 결과의 질문 id */
  fresh: ReadonlySet<number>;
  onChange: (next: { s: ListFilter; sort: ListSort }) => void;
}) {
  const M = copy.subnav.me;
  let shown = cards.filter((c) => f === "all" || (f === "open" ? c.open : !c.open));
  shown = [...shown].sort((a, b) =>
    s === "overlap"
      ? b.shared - a.shared || b.createdAt - a.createdAt
      : s === "deadline"
        ? Number(b.open) - Number(a.open) || a.closesAt - b.closesAt
        : b.createdAt - a.createdAt,
  );
  return (
    <>
      <div className="-mx-4 -mt-1">
        <SubnavLine
          tab="me"
          left={{
            label: M.statusLabel,
            options: LIST_FILTERS.map((id) => ({ id, label: copy.vault.filters[id] })),
            selected: f,
            onSelect: (next) => onChange({ s: next, sort: s }),
          }}
          right={{
            label: M.sortLabel,
            options: LIST_SORTS.map((id) => ({ id, label: M.sorts[id] })),
            selected: s,
            onSelect: (next) => onChange({ s: f, sort: next }),
          }}
        />
      </div>

      {shown.length === 0 ? (
        <p className="my-5 text-center text-[14px] text-ink-muted">{copy.vault.noMatch}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((c) => (
            <li key={c.id} className={`${c.catClass} flex flex-col gap-2.5 rounded-lg border border-line bg-card px-[18px] py-4`}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-bold">
                  <i className="h-2 w-2 rounded-pill bg-cat" aria-hidden="true" />
                  {c.catName}
                </span>
                <span className="flex items-center gap-1">
                  {fresh.has(c.questionId) ? (
                    <span className="rounded-pill bg-pick-soft px-2 py-0.5 text-[12px] font-bold text-pick-text">{copy.results.ready}</span>
                  ) : (
                    <span className={`text-[12px] font-bold ${c.open ? "text-ink" : "text-ink-muted"}`}>{c.status}</span>
                  )}
                  <ListMenu answerId={c.id} editHref={c.open ? `/q/${c.questionId}?write=1` : null} />
                </span>
              </div>
              <Link href={`/a/${c.id}`} className="text-[17px] leading-6 font-extrabold">
                {c.title}
              </Link>
              <table className="w-full border-collapse">
                <tbody>
                  {c.items.map((it) => (
                    <tr key={it.key} className="border-t border-card-sunken">
                      <td className="py-[9px] text-[16px] font-bold">{it.name}</td>
                      <td className="w-14 py-[9px]">
                        <span
                          className={`pk-num flex h-[26px] items-center justify-center rounded-sm text-[13px] font-extrabold ${it.first ? "bg-pick-soft text-pick-text" : "bg-card-sunken"}`}
                        >
                          {it.rank}
                        </span>
                      </td>
                      <td className="pk-num w-14 py-[9px] text-right text-[12px] text-ink-muted">{it.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex items-center justify-between border-t border-card-sunken pt-2.5 text-[12px] text-ink-muted">
                <span>{c.meta}</span>
                <Link href={`/q/${c.questionId}/result`} className="flex min-h-8 items-center text-[13px] font-bold text-ink">
                  {copy.vault.seeResult}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
