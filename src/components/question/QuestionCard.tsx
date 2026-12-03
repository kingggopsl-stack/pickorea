import Link from "next/link";
import { catClass } from "@/lib/categories";
import { fmt, mmdd } from "@/lib/format";
import type { Question } from "@/lib/data/types";
import { CategoryChip, Chip } from "@/components/ui/Chip";
import { CategoryShape } from "@/components/ui/CategoryShape";

type Props = {
  question: Question;
  count: number;
  preview: string[];
  participated?: boolean;
  closed?: boolean;
};

function Preview({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ol className="pk-qcard-preview">
      {items.map((t, i) => (
        <li key={t}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          {t}
        </li>
      ))}
    </ol>
  );
}

/** 오늘의 질문: 카테고리 색 카드, 숫자 56px, [나도 적기] [답 구경하기] */
export function FeatureQuestionCard({ question, count, preview, participated }: Props) {
  return (
    <article className={`pk-qcard pk-qcard-feature ${catClass(question.category)} !min-h-0 !gap-4`}>
      <div className="pk-qcard-top">
        <div>
          <CategoryChip category={question.category} onSoft />
        </div>
        <div className="pk-count">
          <b>{fmt(count)}</b>
          <small>답변</small>
        </div>
      </div>
      <h2 className="pk-qcard-title mt-6">
        <Link href={`/q/${question.id}`}>
          {question.title}
        </Link>
      </h2>
      <Preview items={preview} />
      <div className="relative z-[2] mt-1 flex gap-2">
        <Link className="pk-btn pk-btn-primary" href={participated ? `/q/${question.id}` : `/q/${question.id}?write=1`}>
          {participated ? "내 답 보기" : "나도 적기"}
        </Link>
        <Link className="pk-btn pk-btn-ghost !h-12 !text-ink" href={`/q/${question.id}`}>
          답 구경하기
        </Link>
      </div>
      <div className="pk-meta">
        <span>오늘의 질문 · {mmdd(question.closes_at)} 마감</span>
      </div>
      <CategoryShape category={question.category} className="pk-shape" />
    </article>
  );
}

/** 피드의 질문 카드. 카드 전체가 링크 */
export function QuestionCard({ question, count, preview, participated, closed }: Props) {
  const tall = preview.length > 0;
  return (
    <Link
      href={`/q/${question.id}`}
      className={`pk-qcard ${catClass(question.category)} ${tall ? "pk-tall" : ""} ${closed ? "pk-qcard-closed" : ""}`}
    >
      <div className="pk-qcard-top">
        <div>
          <CategoryChip category={question.category} />
        </div>
        <div className="pk-count">
          <b>{fmt(count)}</b>
          <small>답변</small>
        </div>
      </div>
      <h3 className="pk-qcard-title">{question.title}</h3>
      <Preview items={preview.slice(0, 2)} />
      <div className="pk-meta">
        {closed ? (
          <Chip variant="quiet">마감</Chip>
        ) : participated ? (
          <Chip variant="quiet">참여함</Chip>
        ) : (
          <span>진행 중</span>
        )}
      </div>
      <CategoryShape category={question.category} className="pk-shape" />
    </Link>
  );
}
