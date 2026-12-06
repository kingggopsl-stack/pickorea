import Link from "next/link";
import { Suspense } from "react";
import { copy } from "@/lib/copy";
import type { QuestionShellData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { ResultTabs } from "@/components/question/ResultTabs";
import { QuestionTagsC } from "./bits";
import { Ticket } from "./Ticket";
import { ComposeC } from "./ComposeC";
import { QuestionCta } from "./QuestionCta";

/** S2 질문 상세 껍데기 (C안): 티켓 → 반투명 탭 [답변][결과] → 본문 → 하단 고정 밀어서 답하기 */
export function QuestionShellC({ data, children }: { data: QuestionShellData; children: React.ReactNode }) {
  const { question: q, count, open, myAnswer, bars } = data;
  return (
    <div className="c-root pb-36">
      <div className="mx-auto max-w-[480px]">
        <header className="flex h-14 items-center justify-between px-3">
          <Link className="c-icon-btn" href="/" aria-label="뒤로">
            <Icon name="back" />
          </Link>
        </header>
        <div className="px-4 pb-4">
          <Ticket question={q} count={count} bars={bars}>
            <div className="px-[22px] pb-2">
              <QuestionTagsC question={q} />
              {q.description && <p className="c-muted mt-2 text-[15px] font-semibold">{q.description}</p>}
            </div>
          </Ticket>
        </div>
        <ResultTabs questionId={q.id} count={count} navClass="c-tabs" tabClass="c-tab" />
        {children}
      </div>
      <div className="c-bottom">
        <div>
          {!open ? (
            <span className="c-btn c-btn-glass w-full">{copy.detail.closed}</span>
          ) : (
            <QuestionCta questionId={q.id} hasAnswer={!!myAnswer} />
          )}
        </div>
      </div>
      {open && (
        <Suspense>
          <ComposeC question={q} myAnswer={myAnswer} />
        </Suspense>
      )}
    </div>
  );
}
