"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
import { markSeen, readSeen, unseenIds } from "@/lib/resultsSeen";
import type { ResultCard, ResultsData } from "@/lib/screens";

const DAY = 86400_000;

/** S10 결과 목록 (v2.4): 제목 → [내가 답한 질문 n] [모든 결과] → 결과 카드. 열면 내 새 결과를 본 것으로 저장한다 */
export function Results({ data }: { data: ResultsData }) {
  // 새 결과는 열 때 한 번 계산하고, 바로 본 것으로 저장한다 (배지는 이 화면에서는 남는다)
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  useEffect(() => {
    const unseen = unseenIds(data.myReadyIds, readSeen());
    setFresh(new Set(unseen));
    markSeen(data.myReadyIds);
    track("result_tab_view", { chip: data.chip, new_count: unseen.length });
  }, [data.chip, data.myReadyIds]);
  const newCount = fresh.size;

  return (
    <div className="mx-auto flex max-w-[480px] flex-col gap-3 px-4">
      <header className="flex h-14 items-center">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{copy.results.title}</h1>
      </header>
      <nav className="flex gap-2" aria-label={copy.results.title}>
        {(["mine", "all"] as const).map((c) => {
          const on = c === data.chip;
          return (
            <Link
              key={c}
              href={c === "mine" ? "/results" : "/results?chip=all"}
              replace
              aria-current={on ? "page" : undefined}
              className={`inline-flex h-10 items-center gap-1 rounded-pill border px-4 text-[14px] font-bold ${on ? "border-ink bg-ink text-on-ink" : "border-line bg-card text-ink"}`}
            >
              {copy.results.chips[c]}
              {c === "mine" && newCount > 0 && <b className={`pk-num ${on ? "text-pick" : "text-pick-text"}`}>{newCount}</b>}
            </Link>
          );
        })}
      </nav>

      {data.cards.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {data.cards.map((c) => (
            <li key={c.question.id}>
              <ResultListCard card={c} fresh={fresh.has(c.question.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-6">
          <p className="text-title">{data.chip === "mine" ? copy.results.emptyMine : copy.results.emptyAll}</p>
          {data.chip === "mine" && (
            <Link className="pk-btn pk-btn-primary pk-btn-sm" href="/results?chip=all" replace>
              {copy.results.seeAll}
            </Link>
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
