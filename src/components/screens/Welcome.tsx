"use client";

import { useActionState, useState } from "react";
import { cancelSignup, completeSignup } from "@/app/actions/auth";
import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import { Check, MemberFields } from "./MemberFields";
import { submitWith } from "./submitWith";

const C = copy.welcome;

/** v3 /welcome: 닉네임 → 연령대·성별(선택) → 만 14세 이상·약관(필수)·마케팅(선택). 필수 2개를 체크해야 [시작하기]가 켜진다 */
export function Welcome({ nickname }: { nickname: string }) {
  const [state, action, pending] = useActionState(completeSignup, {});
  const [left, leave, leavePending] = useActionState(cancelSignup, {});
  const [nick, setNick] = useState(nickname);
  const [over14, setOver14] = useState(false);
  const [terms, setTerms] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const nickError = state.field === "nickname" ? state.error : undefined;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-6 px-4 pt-10 pb-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-title-lg">{C.title}</h1>
        <p className="text-body text-ink-muted">{C.sub}</p>
      </header>

      {/* onSubmit 으로 보내면 오류가 나도 입력한 값이 남는다 (form action 은 끝나면 칸을 비운다) */}
      <form
        className="flex flex-col gap-7"
        onSubmit={(e) => {
          e.preventDefault();
          submitWith(action, e.currentTarget);
        }}
      >
        <div className="pk-field">
          <label htmlFor="pk-welcome-nick">{copy.nickname.label}</label>
          <input
            id="pk-welcome-nick"
            name="nickname"
            className={`pk-input ${nickError ? "is-error" : ""}`}
            value={nick}
            maxLength={LIMITS.nickMax}
            autoComplete="nickname"
            aria-describedby="pk-welcome-nick-hint"
            onChange={(e) => setNick(e.target.value)}
          />
          <p id="pk-welcome-nick-hint" className={`pk-hint ${nickError ? "is-error" : ""}`}>
            {nickError ?? C.nickHint}
          </p>
        </div>

        <MemberFields />

        <div className="flex flex-col rounded-lg border border-line bg-card px-4 py-2">
          <Check name="over14" checked={over14} onChange={setOver14}>
            {C.over14} <b className="font-semibold">{C.required}</b>
          </Check>
          <Check name="terms" checked={terms} onChange={setTerms}>
            <a href="/terms" target="_blank" rel="noreferrer" className="underline">
              {copy.settings.terms}
            </a>
            ·
            <a href="/privacy" target="_blank" rel="noreferrer" className="underline">
              {copy.settings.privacy}
            </a>{" "}
            {C.agree} <b className="font-semibold">{C.required}</b>
          </Check>
          <Check name="marketing">
            {copy.member.marketing} <span className="text-ink-muted">{copy.member.optional}</span>
          </Check>
        </div>

        {state.error && !nickError && (
          <p role="alert" className="pk-hint is-error">
            {state.error}
          </p>
        )}
        <button type="submit" className="pk-btn pk-btn-primary pk-btn-block !h-[52px]" disabled={!over14 || !terms || pending}>
          {pending ? C.submitting : C.submit}
        </button>
      </form>

      <form action={leave} className="flex flex-col items-center gap-2 text-center">
        {leaving ? (
          <>
            <p className="text-body text-ink-muted">{C.leaveWhy}</p>
            {left.error && (
              <p role="alert" className="pk-hint is-error">
                {left.error}
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" className="pk-btn pk-btn-ghost" onClick={() => setLeaving(false)}>
                {C.stay}
              </button>
              <button type="submit" className="pk-btn pk-btn-outline pk-btn-sm" disabled={leavePending}>
                {C.leaveOk}
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="pk-btn pk-btn-ghost !h-11" onClick={() => setLeaving(true)}>
            {C.leave}
          </button>
        )}
      </form>
    </div>
  );
}
