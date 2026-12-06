import { CATEGORIES } from "@/lib/categories";
import { coverOf } from "@/lib/covers";
import { copy } from "@/lib/copy";
import { fmt, mmdd } from "@/lib/format";
import type { Question } from "@/lib/data/types";

/** 절취선 + 양옆 노치 */
export function Perf() {
  return (
    <div className="c-perf" aria-hidden="true">
      <i />
    </div>
  );
}

/** 답 분포 바코드: 상위 20개 항목 언급 수를 막대로, 1위만 cobalt */
export function Barcode({ bars }: { bars: number[] }) {
  if (bars.length === 0) return <div className="c-barcode" aria-hidden="true" />;
  const max = Math.max(...bars, 1);
  return (
    <div className="c-barcode" role="img" aria-label={`답 분포: 상위 ${bars.length}개 항목`}>
      {bars.slice(0, 20).map((n, i) => (
        <span key={i} style={{ height: `${Math.max(12, Math.round((n / max) * 100))}%` }} />
      ))}
    </div>
  );
}

export function untilClose(closesAt: string, now = Date.now()): string {
  const ms = new Date(closesAt).getTime() - now;
  if (ms <= 0) return copy.c.closedLabel;
  const h = Math.floor(ms / 3600_000);
  if (h < 24) return `${Math.max(1, h)}시간`;
  return `${Math.floor(h / 24)}일`;
}

/** 커버 이미지(태그·큰 날짜) */
export function TicketCover({ question, tag }: { question: Question; tag?: string }) {
  return (
    <div className="c-ticket-cover">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={coverOf(question)} alt="" />
      <span className="c-tag">{tag ?? question.series?.name ?? CATEGORIES[question.category].name}</span>
      <span className="c-date c-num">{mmdd(question.opens_at)}</span>
    </div>
  );
}

/** Ticket: 커버 → 질문 → 절취선 → 정보 2칸(참여 n명 · 마감까지) → 답 분포 바코드 */
export function Ticket({ question, count, bars, children }: { question: Question; count: number; bars: number[]; children?: React.ReactNode }) {
  return (
    <article className="c-ticket">
      <TicketCover question={question} />
      <h2 className="c-q px-[22px] pt-4 pb-2">{question.title}</h2>
      {children}
      <Perf />
      <dl className="c-info">
        <div>
          <dt className="c-label">{copy.c.participants}</dt>
          <dd className="c-num !tracking-[-0.04em]">{fmt(count)}명</dd>
        </div>
        <div>
          <dt className="c-label">{copy.c.untilClose}</dt>
          <dd>{untilClose(question.closes_at)}</dd>
        </div>
      </dl>
      <Barcode bars={bars} />
    </article>
  );
}
