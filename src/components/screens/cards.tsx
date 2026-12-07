import Link from "next/link";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import type { CarouselSlot, QuestionSummary } from "@/lib/screens";
import { Chip, CategoryChip } from "@/components/ui/Chip";
import { CategoryShape } from "@/components/ui/CategoryShape";
import { TrackLink } from "@/components/ui/TrackLink";

/** Q-01a 캐러셀 카드 (310px): 슬롯 배지·카테고리 → 답한 사람 수 → 질문 → 지금 많이 적힌 답 3개 → [하나만 적어도 좋아요] */
export function CarouselCard({ slot, s, index }: { slot: CarouselSlot; s: QuestionSummary; index: number }) {
  const q = s.question;
  return (
    <article
      className={`${catClass(q.category)} relative flex min-h-[330px] w-[310px] flex-col gap-2.5 overflow-hidden rounded-[24px] bg-cat-soft p-[22px]`}
      aria-label={`${copy.home.slots[slot]} · ${q.title}`}
    >
      <div className="relative z-[1] flex items-start justify-between gap-3">
        <div className="flex flex-col items-start gap-1.5">
          <span className="inline-flex h-6 items-center rounded-pill bg-ink px-2.5 text-micro !font-bold text-on-ink">{copy.home.slots[slot]}</span>
          <CategoryChip category={q.category} onSoft />
        </div>
        <div className="flex flex-col items-end">
          <b className="pk-num text-[44px] leading-[44px] font-extrabold tracking-[-0.03em]">{fmt(s.count)}</b>
          <small className="text-caption text-ink-muted">{copy.home.answeredBy}</small>
        </div>
      </div>
      <h3 className="relative z-[1] mt-auto max-w-[80%] text-[22px] leading-[30px] font-extrabold tracking-[-0.02em]">
        <TrackLink href={`/q/${q.id}`} event="carousel_click" params={{ slot, index, question_id: q.id }}>
          {q.title}
        </TrackLink>
      </h3>
      {s.top.length > 0 && (
        <p className="relative z-[1] max-w-[72%] text-[14px] leading-5 text-ink-muted">
          {copy.home.topAnswers}
          {s.top
            .slice(0, 3)
            .map((r) => r.display_name)
            .join(" · ")}
        </p>
      )}
      <TrackLink
        className="pk-btn pk-btn-primary relative z-[1] !h-11 self-start !px-[18px] !text-[14px] !font-bold"
        href={s.participated ? `/q/${q.id}` : `/q/${q.id}?write=1`}
        event="carousel_click"
        params={{ slot, index, question_id: q.id, cta: 1 }}
      >
        {s.participated ? copy.home.myAnswer : copy.home.answerOne}
      </TrackLink>
      <CategoryShape category={q.category} className="absolute -right-[22px] -bottom-[22px] h-[130px] w-[130px] fill-cat" />
    </article>
  );
}

/** Q-01c 결과 나온 질문 (흰 카드 230px): "결과 공개" → 질문 → 1 + 1위 항목 → "n명 중 m명이 선택" */
export function ResultRailCard({ s }: { s: QuestionSummary }) {
  const first = s.top[0];
  return (
    <TrackLink
      href={`/q/${s.question.id}/result`}
      event="result_rail_click"
      params={{ question_id: s.question.id }}
      className="flex min-h-[200px] w-[230px] flex-col gap-2 rounded-lg border border-line bg-card p-4"
    >
      <span className="self-start">
        <Chip variant="quiet">{copy.home.resultOpen}</Chip>
      </span>
      <span className="text-[14px] leading-5 font-bold">{s.question.title}</span>
      {first && (
        <span className="mt-auto flex items-baseline gap-2 border-t border-card-sunken pt-3">
          <b className="pk-num text-[40px] leading-[38px] font-extrabold">1</b>
          <b className="text-[18px] leading-6 font-extrabold">{first.display_name}</b>
        </span>
      )}
      {first && <span className="pk-num text-[12px] text-ink-muted">{copy.result.ofTotal(s.count, first.mentions)}</span>}
    </TrackLink>
  );
}

/** S8 질문 모음 카드: 카테고리 점 → 답변 수(40px) → 질문 → 상위 항목 2개 · 참여함 */
export function ListQuestionCard({ s }: { s: QuestionSummary }) {
  const q = s.question;
  return (
    <Link
      href={s.open ? `/q/${q.id}` : `/q/${q.id}/result`}
      className={`${catClass(q.category)} flex items-center gap-3.5 rounded-lg border border-line bg-card p-5`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-1.5 text-[12px] font-bold">
          <i className="h-2 w-2 rounded-pill bg-cat" aria-hidden="true" />
          {CATEGORIES[q.category].name}
          {s.participated && <Chip variant="quiet" className="ml-1">{copy.home.participated}</Chip>}
        </span>
        <span className="text-[17px] leading-6 font-bold">{q.title}</span>
        {s.top.length > 0 && (
          <span className="truncate text-caption text-ink-muted">
            {s.top
              .slice(0, 2)
              .map((r, i) => `${i + 1}위 ${r.display_name}`)
              .join(" · ")}
          </span>
        )}
      </span>
      <span className="flex flex-none flex-col items-end">
        <b className={`pk-num text-display ${s.open ? "" : "text-ink-muted"}`}>{fmt(s.count)}</b>
        <small className="text-[11px] font-bold text-ink-muted">{copy.home.answers(s.count).split(" ")[0]}</small>
      </span>
    </Link>
  );
}
