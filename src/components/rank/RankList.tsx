import { basisText, fmt, pct } from "@/lib/format";
import type { RankRow } from "@/lib/data/types";
import { Chip } from "@/components/ui/Chip";

type Props = {
  rows: RankRow[];
  total: number;
  myItemIds?: Set<number>;
  showPct?: boolean;
  label?: string;
};

/** 언급 TOP: 순위·항목명·언급 수·막대(1위 대비). 1~3위 숫자 40px. 내 항목만 레드. 맨 아래 집계 기준 문구 */
export function RankList({ rows, total, myItemIds, showPct = true, label = "언급 TOP" }: Props) {
  const top = rows[0]?.mentions ?? 1;
  return (
    <section className="pk-rank" aria-label={label}>
      {rows.map((r) => {
        const mine = myItemIds?.has(r.item_id);
        return (
          <div key={r.item_id} className={`pk-rank-row ${r.rank <= 3 ? "is-top" : ""} ${mine ? "is-mine" : ""}`}>
            <span className="pk-rank-num">{r.rank}</span>
            <span className="pk-rank-name">
              {r.display_name}
              {mine && (
                <Chip variant="mine" className="ml-1 align-[2px]">
                  내 답
                </Chip>
              )}
            </span>
            <span className="pk-rank-count">
              {fmt(r.mentions)}명{showPct ? ` · ${pct(r.mentions, total)}%` : ""}
            </span>
            <div className="pk-rank-bar">
              <span style={{ width: `${Math.max(4, Math.round((r.mentions / top) * 100))}%` }} />
            </div>
          </div>
        );
      })}
      <p className="pk-rank-basis">{basisText(total)}</p>
    </section>
  );
}

/** 답변 10개 미만이면 TOP 비공개 */
export function RankCollecting({ count, min }: { count: number; min: number }) {
  return (
    <section className="rounded-lg border border-line bg-card p-5" aria-label="언급 TOP">
      <p className="text-title">아직 모으는 중이에요</p>
      <p className="mt-1 text-body text-ink-muted">
        답변이 {min}개 모이면 순위를 보여드려요. 지금 답변 {fmt(count)}개
      </p>
      <div className="pk-rank-bar mt-4" style={{ gridColumn: "auto" }}>
        <span style={{ width: `${Math.min(100, (count / min) * 100)}%` }} />
      </div>
    </section>
  );
}
