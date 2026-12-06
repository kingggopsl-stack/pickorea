import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt, mmdd } from "@/lib/format";
import type { Answer, Question, RankRow } from "@/lib/data/types";
import type { QuestionSummary } from "@/lib/screens";
import { Chip } from "@/components/ui/Chip";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { QuestionTags } from "@/components/question/QuestionTags";

function Preview({ rows, max = 3 }: { rows: RankRow[]; max?: number }) {
  if (rows.length === 0) return null;
  return (
    <ol className="pk-qcard-preview">
      {rows.slice(0, max).map((r, i) => (
        <li key={r.item_id}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          {r.display_name}
        </li>
      ))}
    </ol>
  );
}

/** 오늘의 질문 (A안): 카테고리 색 카드, 답변 수 56px, 시리즈 칩, 상위 3개, [하나만 적어도 좋아요] */
export function FeatureCardA({ s }: { s: QuestionSummary }) {
  const q = s.question;
  return (
    <article className={`pk-qcard pk-qcard-feature ${catClass(q.category)} !min-h-0 !gap-4`}>
      <div className="pk-qcard-top">
        <QuestionTags question={q} max={2} onSoft />
        <div className="pk-count">
          <b>{fmt(s.count)}</b>
          <small>답변</small>
        </div>
      </div>
      <h2 className="pk-qcard-title mt-4">
        <Link href={`/q/${q.id}`}>{q.title}</Link>
      </h2>
      <Preview rows={s.top} />
      <div className="relative z-[2] mt-1 flex flex-wrap gap-2">
        <Link className="pk-btn pk-btn-primary" href={s.participated ? `/q/${q.id}` : `/q/${q.id}?write=1`}>
          {s.participated ? copy.home.myAnswer : copy.home.answerOne}
        </Link>
        <Link className="pk-btn pk-btn-ghost !h-12 !text-ink" href={`/q/${q.id}`}>
          {copy.home.seeAnswers}
        </Link>
      </div>
      <div className="pk-meta">
        <span>
          {copy.home.today} · {mmdd(q.closes_at)} 마감
        </span>
      </div>
      <CategoryShape category={q.category} className="pk-shape" />
    </article>
  );
}

/** 피드의 질문 카드 (A안). 카드 전체가 링크 */
export function QuestionCardA({ s }: { s: QuestionSummary }) {
  const q = s.question;
  const tall = s.top.length > 0;
  return (
    <Link href={`/q/${q.id}`} className={`pk-qcard ${catClass(q.category)} ${tall ? "pk-tall" : ""} ${!s.open ? "pk-qcard-closed" : ""}`}>
      <div className="pk-qcard-top">
        <QuestionTags question={q} max={2} />
        <div className="pk-count">
          <b>{fmt(s.count)}</b>
          <small>답변</small>
        </div>
      </div>
      <h3 className="pk-qcard-title">{q.title}</h3>
      <Preview rows={s.top} max={2} />
      <div className="pk-meta">
        {!s.open ? <Chip variant="quiet">{copy.home.closed}</Chip> : s.participated ? <Chip variant="quiet">{copy.home.participated}</Chip> : <span>진행 중</span>}
      </div>
      <CategoryShape category={q.category} className="pk-shape" />
    </Link>
  );
}

/** 결과 나온 질문 (A안): 1위를 크게 */
export function ResultCardA({ s }: { s: QuestionSummary }) {
  const q = s.question;
  const first = s.top[0];
  return (
    <Link href={`/q/${q.id}/result`} className={`pk-qcard ${catClass(q.category)} !min-h-0`}>
      <QuestionTags question={q} max={1} />
      <h3 className="pk-qcard-title !text-[15px] !leading-[22px] text-ink-muted">{q.title}</h3>
      {first && (
        <div className="relative z-[1] flex flex-col">
          <span className="pk-num text-display">1</span>
          <span className="text-title">{first.display_name}</span>
          <span className="pk-num text-caption text-ink-muted">{copy.result.ofTotal(s.count, first.mentions)}</span>
        </div>
      )}
      <CategoryShape category={q.category} className="pk-shape" />
    </Link>
  );
}

/** 피드 사이에 섞는 인기 답 카드 (A안). "나와 n개 겹침" 칩 */
export function FeedAnswerCardA({ answer, question, overlap }: { answer: Answer; question: Question; overlap: number }) {
  return (
    <Link href={`/a/${answer.id}`} className={`pk-acard ${catClass(question.category)} !gap-2`}>
      <span className="text-caption text-ink-muted">{question.title}</span>
      <div className="pk-acard-head">
        <span className="pk-avatar">{Array.from(answer.nickname)[0]}</span>
        {answer.nickname}
        {overlap > 0 && <Chip variant="sponsor">{copy.match.overlapWith(overlap)}</Chip>}
      </div>
      <ul className="pk-acard-items">
        {answer.items.map((it) => (
          <li key={it.position} className="!text-[15px] !leading-[22px]">
            {it.raw_text}
          </li>
        ))}
      </ul>
    </Link>
  );
}
