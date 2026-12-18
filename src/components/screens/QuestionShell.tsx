import Link from "@/components/ui/Link";
import { Suspense } from "react";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { daysLeft, fmt } from "@/lib/format";
import type { QuestionShellData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { BottomBar } from "@/components/ui/BottomBar";
import { ShareButton } from "@/components/share/ShareButton";
import { QuestionTags } from "@/components/question/QuestionTags";
import { ResultTabs } from "@/components/question/ResultTabs";
import { Compose } from "./Compose";

/** S2 질문 상세 껍데기: 질문 카드(태그 3개) → [답변][결과] → 본문 → 하단 고정 [나도 적기]/[내 답 수정] */
export function QuestionShell({ data, children }: { data: QuestionShellData; children: React.ReactNode }) {
  const { question: q, count, open, myAnswer } = data;
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] pb-32">
      <header className="flex h-14 items-center justify-between px-1">
        <Link className="pk-icon-btn" href="/" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <ShareButton path={`/q/${q.id}`} title={q.title} label="질문 공유" />
      </header>
      <section className={`${catClass(q.category)} mx-4 flex flex-col gap-2 rounded-lg border border-line bg-card p-5`}>
        <QuestionTags question={q} />
        <h1 className="text-title-lg">{q.title}</h1>
        {q.description && <p className="text-body text-ink-muted">{q.description}</p>}
        <p className="pk-num text-caption text-ink-muted">
          {fmt(count)}
          {copy.home.answeredBy} · {daysLeft(q.closes_at)}
        </p>
      </section>
      <ResultTabs questionId={q.id} count={count} navClass="mx-4 mt-3 flex border-b border-line" />
      {children}
      <BottomBar>
        {!open ? (
          <span className="pk-btn pk-btn-block bg-card-sunken text-ink-faint">{copy.detail.closed}</span>
        ) : myAnswer ? (
          <Link className="pk-btn pk-btn-primary pk-btn-block" href="?write=1" scroll={false}>
            {copy.detail.edit}
          </Link>
        ) : (
          <Link className="pk-btn pk-btn-primary pk-btn-block" href="?write=1" scroll={false}>
            {copy.detail.write}
          </Link>
        )}
      </BottomBar>
      {open && (
        <Suspense>
          <Compose question={q} myAnswer={myAnswer} />
        </Suspense>
      )}
    </div>
  );
}
