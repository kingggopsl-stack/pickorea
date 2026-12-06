"use client";

import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import { useNickname } from "@/hooks/useNickname";

/** A-02 "픽커 2481로 등록됐어요 [이름 바꾸기]" (A안) */
export function NicknameA({ initial, mode = "registered" }: { initial: string; mode?: "registered" | "profile" }) {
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
      <span className={mode === "profile" ? "text-title" : "text-body"}>{mode === "profile" ? n.name : copy.nickname.registered(n.name)}</span>
      <button type="button" className="pk-btn pk-btn-outline pk-btn-sm flex-none" onClick={() => n.setEditing(true)}>
        {copy.nickname.change}
      </button>
    </div>
  );
}
