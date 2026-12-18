"use client";

import { useState } from "react";
import Link from "@/components/ui/Link";
import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import { useShare } from "@/hooks/useShare";
import { useNickname } from "@/hooks/useNickname";
import { Toast } from "./ShareButton";

/** S4 티켓 아래: [이 티켓 저장하기] + [링크 복사] [Threads] [이름 바꾸기]. 저장하고 나면 로그인 안내 한 줄 (v3) */
export function TicketActions({ answerId, questionTitle, nickname, canLogin }: { answerId: string; questionTitle: string; nickname: string; canLogin: boolean }) {
  const [saved, setSaved] = useState(false);
  const sh = useShare();
  const n = useNickname(nickname);
  return (
    <div className="mt-3.5 flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          className="pk-btn pk-btn-primary col-span-3 !h-[52px]"
          disabled={sh.saving}
          onClick={async () => {
            await sh.saveImage(`/a/${answerId}/card`, "pickorea-ticket.png", "ticket_save", { answer_id: answerId });
            setSaved(true);
          }}
        >
          {sh.saving ? copy.share.saving : copy.share.saveTicket}
        </button>
        <button type="button" className="pk-btn pk-btn-outline !h-11 !px-2 !text-[14px]" onClick={() => sh.copyLink(`/a/${answerId}`, { answer_id: answerId, from: "done" })}>
          {copy.share.copyLink}
        </button>
        <button
          type="button"
          className="pk-btn pk-btn-outline !h-11 !px-2 !text-[14px]"
          onClick={() => sh.threads(`/a/${answerId}`, copy.share.threadsText(questionTitle), { answer_id: answerId })}
        >
          {copy.share.threadsShort}
        </button>
        <button type="button" className="pk-btn pk-btn-outline !h-11 !px-2 !text-[14px]" aria-expanded={n.editing} onClick={() => n.setEditing(!n.editing)}>
          {copy.nickname.change}
        </button>
      </div>
      {canLogin && saved && (
        <p className="flex items-center justify-between gap-3 text-caption text-ink-muted">
          <span>{copy.share.loginHint}</span>
          <Link href="/login?next=/me" className="inline-flex min-h-11 flex-none items-center font-semibold text-ink underline">
            {copy.settings.login}
          </Link>
        </p>
      )}
      {n.editing && (
        <form
          className="flex flex-col gap-2 rounded-lg bg-card-sunken p-4"
          onSubmit={(e) => {
            e.preventDefault();
            n.save();
          }}
        >
          <label htmlFor="pk-nick" className="text-caption !font-semibold text-ink-muted">
            {copy.nickname.label}
          </label>
          <div className="flex gap-2">
            <input
              id="pk-nick"
              className={`pk-input flex-1 ${n.error ? "is-error" : ""}`}
              value={n.draft}
              maxLength={LIMITS.nickMax}
              autoFocus
              autoComplete="nickname"
              onChange={(e) => n.setDraft(e.target.value)}
            />
            <button type="submit" className="pk-btn pk-btn-primary !h-[52px]" disabled={n.pending}>
              {copy.nickname.save}
            </button>
          </div>
          <p className={`pk-hint ${n.error ? "is-error" : ""}`}>{n.error ?? copy.nickname.hint}</p>
        </form>
      )}
      {sh.toast && <Toast>{sh.toast}</Toast>}
    </div>
  );
}
