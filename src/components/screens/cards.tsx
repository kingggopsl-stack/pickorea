import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { daysLeft, fmt, openedLabel } from "@/lib/format";
import type { Answer } from "@/lib/data/types";
import type { QuestionSummary } from "@/lib/screens";
import { Chip, CategoryChip } from "@/components/ui/Chip";
import { CategoryShape } from "@/components/ui/CategoryShape";

const CARD = "relative flex flex-col gap-2.5 overflow-hidden rounded-lg border border-line bg-card p-5";

/** 피드 카드 메타 줄: "수요 먹픽 · 진행 중" */
function metaLine(s: QuestionSummary): string {
  const status = s.open ? copy.home.inProgress : copy.home.closed;
  return s.question.series ? `${s.question.series.name} · ${status}` : status;
}

/** 오늘의 질문: 카테고리 색 카드, 오른쪽 위 답한 사람 수 56px, 상위 3개 미리보기, [하나만 적어도 좋아요] */
export function FeatureCard({ s }: { s: QuestionSummary }) {
  const q = s.question;
  return (
    <article className={`${catClass(q.category)} relative flex min-h-[330px] flex-col gap-2.5 overflow-hidden rounded-lg bg-cat-soft p-6`}>
      <div className="relative z-[1] flex items-start justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <CategoryChip category={q.category} onSoft />
          {q.series && <Chip variant="on-soft">{q.series.name}</Chip>}
        </div>
        <div className="flex flex-col items-end">
          <b className="pk-num text-display-xl">{fmt(s.count)}</b>
          <small className="text-caption text-ink-muted">{copy.home.answeredBy}</small>
        </div>
      </div>
      <p className="relative z-[1] mt-auto text-caption !font-semibold text-ink-muted">
        {copy.home.today} · {daysLeft(q.closes_at)}
      </p>
      <h2 className="relative z-[1] max-w-[78%] text-title-lg">
        <Link href={`/q/${q.id}`}>{q.title}</Link>
      </h2>
      {s.top.length > 0 && (
        <ol className="relative z-[1] max-w-[62%] text-body">
          {s.top.slice(0, 3).map((r, i) => (
            <li key={r.item_id}>
              <span className="pk-num mr-2 text-caption text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
              {r.display_name}
            </li>
          ))}
        </ol>
      )}
      <Link
        className="pk-btn pk-btn-primary relative z-[1] mt-1 self-start"
        href={s.participated ? `/q/${q.id}` : `/q/${q.id}?write=1`}
      >
        {s.participated ? copy.home.myAnswer : copy.home.answerOne}
      </Link>
      <CategoryShape category={q.category} className="absolute -right-5 -bottom-5 h-[136px] w-[136px] fill-cat" />
    </article>
  );
}

/** 지금 인기 질문 카드: 칩 → 답변 수(40px) → 질문 → 메타(또는 참여함). 카드 전체가 링크 */
export function QuestionCard({ s }: { s: QuestionSummary }) {
  const q = s.question;
  return (
    <Link href={`/q/${q.id}`} className={`${CARD} ${catClass(q.category)} ${s.count >= 100 ? "min-h-[220px]" : ""}`}>
      <span className="self-start">
        <CategoryChip category={q.category} />
      </span>
      <b className={`pk-num text-display ${s.open ? "" : "text-ink-muted"}`}>{fmt(s.count)}</b>
      <h3 className={`text-[17px] font-bold leading-6 ${s.open ? "" : "text-ink-muted"}`}>{q.title}</h3>
      {s.participated ? (
        <span className="self-start">
          <Chip variant="quiet">{copy.home.participated}</Chip>
        </span>
      ) : (
        <p className="relative z-[1] pr-10 text-caption text-ink-muted">{metaLine(s)}</p>
      )}
      <CategoryShape category={q.category} className="absolute -right-3.5 -bottom-3.5 h-16 w-16 fill-cat" />
    </Link>
  );
}

/** 새 질문: 가로 카드 (왼쪽 칩·질문·열린 날, 오른쪽 답변 수) */
export function FreshCard({ s }: { s: QuestionSummary }) {
  const q = s.question;
  return (
    <Link href={`/q/${q.id}`} className={`${CARD} ${catClass(q.category)} !flex-row items-center gap-3.5`}>
      <div className="flex flex-1 flex-col gap-1.5">
        <span className="self-start">
          <CategoryChip category={q.category} />
        </span>
        <h3 className="text-[17px] font-bold leading-6">{q.title}</h3>
        <p className="text-caption text-ink-muted">{openedLabel(q.opens_at, q.closes_at)}</p>
      </div>
      <b className="pk-num text-display">{fmt(s.count)}</b>
    </Link>
  );
}

/** 결과 나온 질문: 마감 칩 · 답변 수 → 질문 → 구분선 아래 1위 */
export function ResultCard({ s }: { s: QuestionSummary }) {
  const q = s.question;
  const first = s.top[0];
  return (
    <Link href={`/q/${q.id}/result`} className={CARD}>
      <div className="flex items-center justify-between">
        <Chip variant="quiet">{copy.home.closedResult}</Chip>
        <span className="pk-num text-caption text-ink-muted">{copy.home.answers(s.count)}</span>
      </div>
      <h3 className="text-[17px] font-bold leading-6">{q.title}</h3>
      {first && (
        <div className="flex items-baseline gap-2.5 border-t border-line pt-2.5">
          <b className="pk-num text-display">1</b>
          <span className="flex-1 text-[17px] font-semibold">{first.display_name}</span>
          <span className="pk-num text-caption text-ink-muted">{copy.home.picked(first.mentions)}</span>
        </div>
      )}
    </Link>
  );
}

/** 피드 사이에 섞는 인기 답 카드: 아바타·닉네임 → 항목 → "나와 n개 겹침" */
export function FeedAnswerCard({ answer, overlap }: { answer: Answer; overlap: number }) {
  return (
    <Link href={`/a/${answer.id}`} className={CARD}>
      <span className="flex items-center gap-2 text-caption !font-semibold">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-card-sunken text-[12px] font-bold">
          {Array.from(answer.nickname)[0]}
        </span>
        {answer.nickname}
      </span>
      <ul className="flex flex-col gap-1 text-body !font-medium">
        {answer.items.map((it) => (
          <li key={it.position}>· {it.raw_text}</li>
        ))}
      </ul>
      {overlap > 0 && (
        <span className="self-start">
          <Chip variant="quiet">{copy.match.overlapWith(overlap)}</Chip>
        </span>
      )}
    </Link>
  );
}
