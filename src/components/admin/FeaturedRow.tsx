"use client";

import { useState, useTransition } from "react";
import { setFeatured, type AdminResult } from "@/app/actions/admin";
import { INPUT, Result } from "./ui";

type Option = { id: number; title: string; on: string | null };
const short = (d: string) => d.slice(5).replace("-", ".");

/** 날짜 하나의 오늘의 질문. 이미 정한 것을 바꾸거나 다른 날에서 옮겨 올 때 물어본다 */
export function FeaturedRow({ date, label, current, options }: { date: string; label: string | null; current: number | null; options: Option[] }) {
  const [value, setValue] = useState(current);
  const [state, setState] = useState<AdminResult>({});
  const [pending, start] = useTransition();
  const save = () => {
    const next = options.find((o) => o.id === value);
    const before = options.find((o) => o.id === current);
    const ask = [
      before && (next ? `${short(date)}의 "${before.title}" 대신 넣을까요?` : `${short(date)}의 "${before.title}" 지정을 지울까요?`),
      next?.on && next.on !== date && `이 질문은 ${short(next.on)}에 지정돼 있어요. 옮기면 ${short(next.on)}은 비어요`,
    ].filter(Boolean);
    if (ask.length && !confirm(ask.join("\n"))) return;
    start(async () => {
      try {
        setState(await setFeatured(date, value));
      } catch {
        setState({ error: "잠시 후 다시 시도해 주세요" });
      }
    });
  };
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
      <span className="pk-num w-20 flex-none text-label">
        {short(date)} {label && <span className="text-caption text-ink-muted">{label}</span>}
      </span>
      <select aria-label={`${short(date)} 오늘의 질문`} className={`${INPUT} min-w-0 flex-1 basis-60`} value={value ?? ""} onChange={(e) => setValue(Number(e.target.value) || null)}>
        <option value="">{options.length ? "정하지 않음" : "이날 열려 있는 질문이 없어요"}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title}
            {o.on && o.on !== date ? ` (${short(o.on)}에 지정됨)` : ""}
          </option>
        ))}
      </select>
      <Result state={state.error ? state : {}} />
      <button type="button" className="pk-btn pk-btn-outline !h-11 !px-4" disabled={pending || value === current} onClick={save}>
        저장
      </button>
    </li>
  );
}
