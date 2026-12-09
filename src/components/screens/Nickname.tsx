"use client";

import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import { useNickname } from "@/hooks/useNickname";

/** A-02 "픽커 2481로 등록됐어요 [이름 바꾸기]" */
export function Nickname({ initial, mode = "registered", note }: { initial: string; mode?: "registered" | "profile" | "setting"; note?: string }) {
  const n = useNickname(initial);
  if (n.editing) {
    return (
      <form
        className="flex flex-col gap-2"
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
    );
  }
  return (
    <div className="flex items-center justify-between gap-3">
      {mode === "setting" ? (
        <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <span className="text-body-lg">{copy.settings.nickname}</span>
          <span className="truncate text-[15px] text-ink-muted">{n.name}</span>
        </span>
      ) : mode === "profile" ? (
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-pill bg-card-sunken text-[16px] font-extrabold" aria-hidden="true">
            {Array.from(n.name)[0]}
          </span>
          <span className="flex min-w-0 flex-col">
            <b className="text-[20px] font-bold leading-7">{n.name}</b>
            {note && <span className="text-caption text-ink-muted">{note}</span>}
          </span>
        </span>
      ) : (
        <span className="text-[14px] leading-5">
          <b className="font-bold">{n.name}</b>
          {copy.nickname.registered(n.name).slice(n.name.length)}
        </span>
      )}
      <button type="button" className="pk-btn pk-btn-outline pk-btn-sm flex-none bg-card" onClick={() => n.setEditing(true)}>
        {copy.nickname.change}
      </button>
    </div>
  );
}
