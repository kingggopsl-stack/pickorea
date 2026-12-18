"use client";

import Link from "@/components/ui/Link";
import { useActionState } from "react";
import { logout, updateMemberInfo } from "@/app/actions/auth";
import { copy } from "@/lib/copy";
import type { AgeBand, Gender } from "@/lib/auth/profile";
import { Check, MemberFields } from "./MemberFields";
import { submitWith } from "./submitWith";

const C = copy.member;
export type MemberInfo = { ageBand: AgeBand | null; gender: Gender | null; marketing: boolean };

/** 설정 › 내 정보 (로그인한 회원만): 연령대·성별·마케팅 수신 */
export function MemberInfoForm({ info }: { info: MemberInfo }) {
  const [state, action, pending] = useActionState(updateMemberInfo, {});
  return (
    <form
      className="flex flex-col gap-4 border-b border-line bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        submitWith(action, e.currentTarget);
      }}
    >
      <MemberFields age={info.ageBand} gender={info.gender} />
      <Check name="marketing" defaultChecked={info.marketing}>
        {C.marketing}
      </Check>
      <div className="flex items-center justify-end gap-3">
        <span role="status" className={`text-caption ${state.error ? "text-pick-text" : "text-ink-muted"}`}>
          {pending ? "" : (state.error ?? (state.ok ? C.saved : ""))}
        </span>
        <button type="submit" className="pk-btn pk-btn-outline pk-btn-sm" disabled={pending}>
          {copy.nickname.save}
        </button>
      </div>
    </form>
  );
}

/** 설정 맨 아래: 로그아웃·탈퇴 */
export function LeaveRows() {
  return (
    <div className="mt-6 flex flex-col gap-2 px-4 pb-6">
      <p className="text-caption text-ink-muted">{C.logoutHint}</p>
      <div className="flex gap-2">
        <form action={logout}>
          <button type="submit" className="pk-btn pk-btn-outline pk-btn-sm">
            {C.logout}
          </button>
        </form>
        <Link href="/me/settings/withdraw" className="pk-btn pk-btn-ghost !h-9">
          {C.withdraw}
        </Link>
      </div>
    </div>
  );
}
