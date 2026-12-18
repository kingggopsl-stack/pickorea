"use client";

import Link from "@/components/ui/Link";
import { useActionState, useState } from "react";
import { withdraw } from "@/app/actions/auth";
import { copy } from "@/lib/copy";
import { Icon } from "@/components/ui/Icon";
import { submitWith } from "./submitWith";

const C = copy.withdraw;

/** v3 탈퇴: 쓴 답을 지울지, 이름을 떼고 남길지 고른다 */
export function Withdraw() {
  const [state, action, pending] = useActionState(withdraw, {});
  const [mode, setMode] = useState<"delete" | "keep" | null>(null);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col pb-10">
      <header className="grid h-14 grid-cols-[44px_1fr_44px] items-center px-2">
        <Link className="pk-icon-btn" href="/me/settings" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <h1 className="text-title !font-extrabold">{C.title}</h1>
      </header>
      <form
        className="flex flex-col gap-5 px-4 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          submitWith(action, e.currentTarget);
        }}
      >
        <p className="text-body text-ink-muted">{C.lead}</p>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-title">{C.ask}</legend>
          {(["delete", "keep"] as const).map((m) => (
            <label key={m} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-card p-5 has-checked:border-ink">
              <input type="radio" name="mode" value={m} className="pk-check mt-px !rounded-pill" checked={mode === m} onChange={() => setMode(m)} />
              <span className="flex flex-col gap-1">
                <b className="text-label">{C.modes[m][0]}</b>
                <span className="text-body text-ink-muted">{C.modes[m][1]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {state.error && (
          <p role="alert" className="pk-hint is-error">
            {state.error}
          </p>
        )}
        <button type="submit" className="pk-btn pk-btn-primary pk-btn-block" disabled={!mode || pending}>
          {pending ? C.submitting : C.submit}
        </button>
        <Link href="/me/settings" className="pk-btn pk-btn-ghost self-center">
          {C.cancel}
        </Link>
      </form>
    </div>
  );
}
