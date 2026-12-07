import { basisText, fmt, pct } from "@/lib/format";
import type { RankRow } from "@/lib/data/types";

type Props = {
  rows: RankRow[];
  total: number;
  myItemIds?: Set<number>;
  showPct?: boolean;
  /** 카드 안 제목 (없으면 제목 줄 없음) */
  title?: string;
  /** 이 순위까지 보이고 나머지는 "n~m위 더 보기"로 접는다 */
  foldAfter?: number;
  /** 카드 맨 아래 집계 기준 문구 (결과 탭은 카드 밖에 따로 둔다) */
  basis?: boolean;
};

function Row({ r, max, total, mine, showPct }: { r: RankRow; max: number; total: number; mine: boolean; showPct: boolean }) {
  return (
    <div className={`pk-rank-row ${mine ? "is-mine" : ""}`}>
      <span className="pk-rank-num">{r.rank}</span>
      <span className="pk-rank-name">
        {r.display_name}
        {mine && <em className="ml-1.5 align-[1px] text-micro font-bold not-italic text-pick-text">내 항목</em>}
      </span>
      <span className="pk-rank-count">
        {fmt(r.mentions)}명{showPct ? ` · ${pct(r.mentions, total)}%` : ""}
      </span>
      <div className="pk-rank-bar">
        <span style={{ width: `${Math.max(4, Math.round((r.mentions / max) * 100))}%` }} />
      </div>
    </div>
  );
}

/** 언급 TOP: 순위·항목명·언급 수·막대(1위 대비). 내 항목만 레드 + "내 항목". 집계 기준 문구 필수 */
export function RankList({ rows, total, myItemIds, showPct = false, title, foldAfter, basis = true }: Props) {
  const max = rows[0]?.mentions ?? 1;
  const shown = foldAfter ? rows.slice(0, foldAfter) : rows;
  const folded = foldAfter ? rows.slice(foldAfter) : [];
  const row = (r: RankRow) => <Row key={r.item_id} r={r} max={max} total={total} mine={!!myItemIds?.has(r.item_id)} showPct={showPct} />;
  return (
    <section className="pk-rank" aria-label={title ?? "언급 순위"}>
      {title && <h2 className="pk-rank-title">{title}</h2>}
      {shown.map(row)}
      {folded.length > 0 && (
        <details className="pk-rank-more">
          <summary>
            {folded[0].rank}~{folded[folded.length - 1].rank}위 더 보기
          </summary>
          {folded.map(row)}
        </details>
      )}
      {basis && <p className="pk-rank-basis">{basisText(total)}</p>}
    </section>
  );
}

/** 답변 10개 미만이면 TOP 비공개 */
export function RankCollecting({ count, min }: { count: number; min: number }) {
  return (
    <section className="rounded-lg border border-line bg-card p-5" aria-label="결과">
      <p className="text-title">아직 모으는 중이에요</p>
      <p className="mt-1 text-body text-ink-muted">
        {min}명부터 공개 · 지금 답변 {fmt(count)}개
      </p>
      <div className="pk-rank-bar mt-4" style={{ gridColumn: "auto" }}>
        <span style={{ width: `${Math.min(100, (count / min) * 100)}%` }} />
      </div>
    </section>
  );
}
