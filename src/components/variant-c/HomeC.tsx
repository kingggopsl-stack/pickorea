"use client";

import Link from "next/link";
import { useState } from "react";
import { coverOf } from "@/lib/covers";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import type { HomeData, QuestionSummary } from "@/lib/screens";
import { Wordmark } from "@/components/ui/Wordmark";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { OnboardingC } from "./OnboardingC";
import { TicketDeck } from "./TicketDeck";

/** 작은 티켓 줄 (덱 아래 목록) */
function SmallTicket({ s, result }: { s: QuestionSummary; result?: boolean }) {
  const first = s.top[0];
  return (
    <Link href={result ? `/q/${s.question.id}/result` : `/q/${s.question.id}`} className="c-mini flex items-stretch gap-3 p-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={coverOf(s.question)} alt="" className="h-[72px] w-[72px] flex-none rounded-[14px] object-cover" />
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 border-l-2 border-dashed border-[#C9D3FF] pl-3">
        <span className="text-[15px] leading-[21px] font-extrabold tracking-[-0.03em]">{s.question.title}</span>
        {result && first ? (
          <span className="text-[13px] font-bold">
            <span className="c-num mr-1 text-[20px] text-[#1F4BFF]">1</span>
            {first.display_name}
          </span>
        ) : (
          <span className="c-muted text-[13px] font-bold">
            {copy.c.participants} {fmt(s.count)}명{s.participated ? ` · ${copy.home.participated}` : ""}
          </span>
        )}
      </span>
    </Link>
  );
}

function Section({ title, items, result }: { title: string; items: QuestionSummary[]; result?: boolean }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2.5" aria-label={title}>
      <h2 className="c-label c-on-blue-muted px-1 pt-4">{title}</h2>
      {items.map((s) => (
        <SmallTicket key={s.question.id} s={s} result={result} />
      ))}
    </section>
  );
}

/** S1 홈 (C안): cobalt 바탕 → 오늘의 티켓 덱 → 밀어서 답하기 → 작은 티켓 목록 */
export function HomeC({ data }: { data: HomeData }) {
  const [demo, setDemo] = useState(false);
  const popularQs = data.popular.flatMap((e) => (e.kind === "question" ? [e.q] : []));
  return (
    <div className="c-root">
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 px-4 pb-10">
        <header className="flex h-14 items-center justify-between">
          <h1>
            <Wordmark size={24} />
          </h1>
          <Link className="c-icon-btn" href="/me" aria-label={copy.home.vault}>
            <Icon name="list" />
          </Link>
        </header>

        <OnboardingC where="home" onShow={setDemo} />

        {data.resultReady && (
          <Link href={`/q/${data.resultReady.question.id}/result`} className="flex items-center justify-between rounded-[22px] bg-[#D7FF3A] px-5 py-4 text-[#111]">
            <span className="flex flex-col">
              <span className="text-[15px] font-extrabold">{copy.home.resultReady}</span>
              <span className="text-[13px] font-bold">{data.resultReady.question.title}</span>
            </span>
            <Icon name="back" className="rotate-180" />
          </Link>
        )}

        {data.deck.length > 0 ? <TicketDeck deck={data.deck} demo={demo} /> : <p className="py-10">{copy.home.empty}</p>}

        <Section title={copy.home.popular} items={popularQs} />
        <Section title={copy.home.fresh} items={data.fresh} />
        <Section title={copy.home.results} items={data.results} result />
      </div>
      <div className="bg-paper text-ink">
        <SiteFooter />
      </div>
    </div>
  );
}
