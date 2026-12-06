"use client";

import { copy } from "@/lib/copy";
import { LIMITS } from "@/lib/validation";
import { useNickname } from "@/hooks/useNickname";

/** A-02 이름 바꾸기 (C안 모양, 흰 티켓 위) */
export function NicknameC({ initial, mode = "registered" }: { initial: string; mode?: "registered" | "profile" }) {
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
        <label htmlFor="c-nick" className="c-label c-muted">
          {copy.nickname.label}
        </label>
        <div className="flex items-end gap-2">
          <input id="c-nick" className={`c-line-input flex-1 ${n.error ? "is-error" : ""}`} value={n.draft} maxLength={LIMITS.nickMax} autoFocus onChange={(e) => n.setDraft(e.target.value)} />
          <button type="submit" className="c-btn c-btn-ink !h-11" disabled={n.pending}>
            {copy.nickname.save}
          </button>
        </div>
        <p className={`text-[13px] font-semibold ${n.error ? "text-[#C8281C]" : "c-muted"}`}>{n.error ?? copy.nickname.hint}</p>
      </form>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={mode === "profile" ? "text-[22px] font-extrabold tracking-[-0.04em]" : "text-[15px] font-bold"}>
        {mode === "profile" ? n.name : copy.nickname.registered(n.name)}
      </span>
      <button type="button" className="c-btn c-btn-line !h-10 flex-none !px-4 !text-[13px]" onClick={() => n.setEditing(true)}>
        {copy.nickname.change}
      </button>
    </div>
  );
}
