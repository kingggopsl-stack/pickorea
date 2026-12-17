"use client";

import { useState } from "react";
import { uploadPickImage } from "@/app/actions/adminPicks";
import { shrinkImage } from "@/lib/admin/image";
import { Result } from "./ui";

/** 사진 한 장 올리기. 고르면 바로 올라가고, 글에는 저장을 눌러야 붙는다 */
export function ImageField({ label, value, onChange }: { label: string; value: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const small = await shrinkImage(file).catch(() => null);
      if (!small) return setError("이 사진은 읽지 못했어요. JPG나 PNG로 바꿔서 올려 주세요");
      const form = new FormData();
      form.set("file", small);
      const r = await uploadPickImage(form);
      if (r.url) onChange(r.url);
      else setError(r.error ?? "잠시 후 다시 시도해 주세요");
    } catch {
      setError("잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label={label}>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt={`${label} 미리보기`} className="h-20 w-28 rounded-md border border-line object-cover" />
      )}
      <label className={`pk-btn pk-btn-outline !h-11 !px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${busy ? "opacity-60" : ""}`}>
        {busy ? "올리는 중…" : value ? `${label} 바꾸기` : `${label} 올리기`}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {value && (
        <button type="button" className="pk-btn pk-btn-ghost !h-11 !px-4" disabled={busy} onClick={() => onChange(null)}>
          사진 빼기
        </button>
      )}
      <Result state={{ error: error || undefined }} />
    </div>
  );
}
