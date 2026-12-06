"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { copy } from "@/lib/copy";
import type { QuestionSummary } from "@/lib/screens";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Ticket } from "./Ticket";
import { SlideButton } from "./SlideButton";

const SWIPE_PX = 60;

/**
 * TicketDeck: 티켓 3장을 겹쳐 놓고 좌우 스와이프로 넘긴다 + 늘 [다음 티켓 →] 버튼 (쉬운 길 규칙 2).
 * 하단 SlideButton "밀어서 답하기" 는 지금 맨 앞 티켓의 질문에 답하러 간다.
 */
export function TicketDeck({ deck, demo }: { deck: QuestionSummary[]; demo: boolean }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [front, setFront] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);
  const n = deck.length;
  const current = deck[front];

  function next(how: "swipe" | "button") {
    if (n < 2 || leaving) return;
    track(how === "swipe" ? "deck_swipe" : "deck_next_button", { from: current.question.id });
    if (reduced) {
      setFront((f) => (f + 1) % n);
      return;
    }
    setLeaving(true);
    setTimeout(() => {
      setFront((f) => (f + 1) % n);
      setLeaving(false);
    }, 550);
  }

  if (!current) return null;
  return (
    <section className="flex flex-col gap-4" aria-label={copy.home.today}>
      <p className="c-label c-on-blue-muted px-1" aria-live="polite">
        {copy.c.todayTicket(front + 1, n)}
      </p>
      <div
        className="c-deck"
        onPointerDown={(e) => {
          startX.current = e.clientX;
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          if (startX.current != null && Math.abs(e.clientX - startX.current) > SWIPE_PX) {
            swiped.current = true;
            next("swipe");
          }
          startX.current = null;
        }}
        onClickCapture={(e) => {
          // 스와이프 끝에 링크가 눌리지 않게
          if (swiped.current) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
      >
        {deck.map((s, i) => {
          const pos = (i - front + n) % n;
          return (
            <div key={s.question.id} className={`c-deck-card ${pos === 0 && leaving ? "is-leaving" : ""}`} data-pos={pos} aria-hidden={pos !== 0}>
              <Link href={`/q/${s.question.id}`} tabIndex={pos === 0 ? 0 : -1} className="block" draggable={false}>
                <Ticket question={s.question} count={s.count} bars={s.bars}>
                  {s.top.length > 0 && (
                    <ol className="flex flex-col gap-1 px-[22px] pb-2">
                      {s.top.map((r, j) => (
                        <li key={r.item_id} className="flex gap-2 text-[15px] font-bold">
                          <span className="c-muted c-num !tracking-normal">{String(j + 1).padStart(2, "0")}</span>
                          {r.display_name}
                        </li>
                      ))}
                    </ol>
                  )}
                </Ticket>
              </Link>
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <button type="button" className="c-btn c-btn-glass self-end" onClick={() => next("button")}>
          {copy.c.nextTicket} →
        </button>
      )}
      <SlideButton
        name="home"
        label={current.participated ? copy.home.myAnswer : copy.c.slideAnswer}
        demo={demo}
        onComplete={() => router.push(current.participated ? `/q/${current.question.id}` : `/q/${current.question.id}?write=1`)}
      />
    </section>
  );
}
