"use client";

import Link from "next/link";
import { useState } from "react";
import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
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

type Filter = "all" | "open" | "closed";
type Sort = "recent" | "overlap" | "deadline";

/** P-01 (v2.3) 내 리스트: 상태 탭(전체·진행 중·결과 나옴) + 정렬 → 리스트 카드(표) */
export function VaultLists({ cards }: { cards: VaultCard[] }) {
  const [f, setF] = useState<Filter>("all");
  const [s, setS] = useState<Sort>("recent");
  const counts = { all: cards.length, open: cards.filter((c) => c.open).length, closed: cards.filter((c) => !c.open).length };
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
      <div className="rounded-[16px] border border-line bg-card p-1.5">
        <div role="tablist" aria-label="상태" className="grid grid-cols-3 gap-1">
          {(["all", "open", "closed"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={k === f}
              onClick={() => (setF(k), track("vault_filter", { status: k }))}
              className={`h-10 rounded-md text-[14px] font-bold ${k === f ? "bg-ink text-on-ink" : "text-ink-muted"}`}
            >
              {copy.vault.filters[k]} {counts[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="-mt-0.5 flex items-center gap-1.5">
        <span className="mr-0.5 text-[12px] font-bold text-ink-muted">{copy.vault.sortLabel}</span>
        {(["recent", "overlap", "deadline"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === s}
            onClick={() => (setS(k), track("vault_sort", { sort: k }))}
            className={`h-8 rounded-pill border px-2.5 text-[12px] font-bold ${k === s ? "border-ink bg-card text-ink" : "border-transparent text-ink-muted"}`}
          >
            {copy.vault.sorts[k]}
          </button>
        ))}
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
                  <span className={`text-[12px] font-bold ${c.open ? "text-ink" : "text-ink-muted"}`}>{c.status}</span>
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
