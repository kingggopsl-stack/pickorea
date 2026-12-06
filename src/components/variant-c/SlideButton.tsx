"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { copy } from "@/lib/copy";
import { useReducedMotion } from "@/hooks/useReducedMotion";

type Props = {
  label: string;
  /** 실행. Promise 를 돌려주면 끝날 때까지 손잡이가 끝에 머문다 */
  onComplete: () => void | Promise<void>;
  disabled?: boolean;
  doneLabel?: string;
  /** 처음 들어온 사람에게 손잡이가 한 번 저절로 밀리는 시범 (쉬운 길 규칙 3) */
  demo?: boolean;
  /** GA 이벤트에 붙일 위치 이름 */
  name: string;
  /** 값이 바뀌면 처음 상태로 (예: 등록 실패 문구) */
  resetSignal?: unknown;
};

const HANDLE = 52;
const PAD = 8;
const TAP_SLOP = 6; // 이만큼 안 움직였으면 탭으로 본다
const HELP_AFTER_MS = 3000;

/**
 * SlideButton: 높이 68px 알약, 왼쪽 라임 손잡이 52px. 끝까지 밀면 실행.
 * 쉬운 길 규칙 1: 손잡이를 탭해도 실행. 밀기를 3초 안에 못 끝내면 "눌러도 돼요" 말풍선.
 * 키보드: 손잡이에 포커스 후 Enter/Space.
 */
export function SlideButton({ label, onComplete, disabled, doneLabel, demo, name, resetSignal }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);
  const [help, setHelp] = useState(false);
  const reduced = useReducedMotion();
  const start = useRef<{ px: number; t: number; moved: boolean } | null>(null);
  const helpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const maxX = () => (trackRef.current ? trackRef.current.clientWidth - HANDLE - PAD * 2 : 240);

  useEffect(() => () => void (helpTimer.current && clearTimeout(helpTimer.current)), []);

  // 첫 방문 시범: 손잡이가 한 번 저절로 밀렸다 돌아온다
  useEffect(() => {
    if (!demo || reduced) return;
    const t1 = setTimeout(() => setX(Math.min(120, maxX() * 0.5)), 700);
    const t2 = setTimeout(() => setX(0), 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [demo, reduced]);

  async function fire(how: "slide" | "tap") {
    if (done || disabled) return;
    setDone(true);
    setHelp(false);
    setX(maxX());
    track(how === "tap" ? "slide_tap_fallback" : "slide_complete", { where: name });
    try {
      await onComplete();
    } catch {
      setDone(false);
      setX(0);
    }
  }

  useEffect(() => {
    if (resetSignal === undefined || resetSignal === null) return;
    setDone(false);
    setX(0);
  }, [resetSignal]);

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (done || disabled) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { px: e.clientX, t: Date.now(), moved: false };
    setDragging(true);
    helpTimer.current = setTimeout(() => setHelp(true), HELP_AFTER_MS);
  }

  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!start.current || done) return;
    const dx = e.clientX - start.current.px;
    if (!start.current.moved && Math.abs(dx) > TAP_SLOP) {
      start.current.moved = true;
      track("slide_start", { where: name });
    }
    setX(Math.max(0, Math.min(maxX(), dx)));
  }

  function onPointerUp() {
    if (!start.current) return;
    const s = start.current;
    start.current = null;
    setDragging(false);
    if (helpTimer.current) clearTimeout(helpTimer.current);
    if (!s.moved) {
      fire("tap"); // 손잡이 탭 = 실행
      return;
    }
    if (x >= maxX() * 0.85) {
      fire("slide");
    } else {
      track("slide_abandon", { where: name, progress: Math.round((x / maxX()) * 100) });
      setX(0);
      setHelp(true);
    }
  }

  const pct = maxX() > 0 ? x / maxX() : 0;
  return (
    <div className="relative">
    <div
      ref={trackRef}
      className={`c-slide ${done ? "is-done" : ""} ${dragging ? "" : "is-settling"}`}
      aria-disabled={disabled || undefined}
    >
      <div className="c-slide-fill" style={{ width: done ? "100%" : x > 0 ? x + HANDLE + PAD : 0 }} />
      <span className="c-slide-label" style={{ opacity: done ? 1 : 1 - pct * 0.8 }}>
        {done ? (doneLabel ?? label) : `${label} ›››`}
      </span>
      <button
        type="button"
        className={`c-slide-handle ${!done && !dragging && x === 0 && !disabled ? "is-hint" : ""}`}
        style={{ transform: `translateX(${x}px)` }}
        aria-label={`${label} (눌러도 돼요)`}
        disabled={disabled}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fire("tap");
          }
        }}
      >
        {done ? "✓" : "›"}
      </button>
    </div>
      {help && !done && (
        <span className="c-slide-bubble" role="status">
          {copy.c.tapOk}
        </span>
      )}
    </div>
  );
}
