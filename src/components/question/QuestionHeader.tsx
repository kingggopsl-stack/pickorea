import Link from "next/link";
import { catClass } from "@/lib/categories";
import { fmt, mmdd } from "@/lib/format";
import type { Question } from "@/lib/data/types";
import { CategoryChip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { ShareButton } from "@/components/share/ShareButton";

export function QuestionHeader({ question, count, closed }: { question: Question; count: number; closed: boolean }) {
  return (
    <>
      <header className="flex h-14 items-center justify-between px-1">
        <Link className="pk-icon-btn" href="/" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <ShareButton path={`/q/${question.id}`} title={question.title} label="질문 공유" />
      </header>
      <section className={`${catClass(question.category)} flex flex-col gap-2.5 px-4 pt-1 pb-4`}>
        <div>
          <CategoryChip category={question.category} />
        </div>
        <h1 className="text-title-lg">{question.title}</h1>
        {question.description && <p className="text-body text-ink-muted">{question.description}</p>}
        <p className="pk-num text-caption text-ink-muted">
          답변 {fmt(count)}개 · {mmdd(question.opens_at)} – {mmdd(question.closes_at)} {closed ? "마감" : "공개"}
        </p>
      </section>
    </>
  );
}
