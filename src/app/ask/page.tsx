import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { copy } from "@/lib/copy";

export const metadata: Metadata = { title: copy.ask.title, robots: { index: false } };

/** S9 질문 제안 자리. 질문 제안·검수는 v2.4 이번 범위가 아니라 준비 중 화면만 둔다 */
export default function AskPage() {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col px-4">
      <header className="flex h-14 items-center">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{copy.ask.title}</h1>
      </header>
      <section className="mt-6 flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-6">
        <h2 className="text-title">{copy.ask.soonTitle}</h2>
        <p className="text-body text-ink-muted">{copy.ask.soon}</p>
        <Link className="pk-btn pk-btn-primary pk-btn-sm mt-1" href="/">
          {copy.ask.cta}
        </Link>
      </section>
    </div>
  );
}
