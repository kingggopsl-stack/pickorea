"use client";

import { useState } from "react";
import { copy } from "@/lib/copy";
import { AGE_BANDS, GENDERS, type AgeBand, type Gender } from "@/lib/auth/profile";

const C = copy.member;

/** 하나만 고르는 칩. 고른 칩을 다시 누르면 해제된다 (선택 정보라 비울 수 있어야 한다) */
function ChoiceChips<T extends string>({ name, label, options, initial, cols }: { name: string; label: string; options: readonly (readonly [T, string])[]; initial: T | null; cols: string }) {
  const [value, setValue] = useState<T | null>(initial);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-caption !font-semibold text-ink-muted">
        {label} <span className="font-normal">{C.optional}</span>
      </legend>
      <input type="hidden" name={name} value={value ?? ""} />
      <div className={`grid gap-2 ${cols}`}>
        {options.map(([id, text]) => (
          <button key={id} type="button" className="pk-choice" aria-pressed={value === id} onClick={() => setValue(value === id ? null : id)}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** 연령대 6칩·성별 3칩 (선택). /welcome 과 설정이 함께 쓴다 */
export function MemberFields({ age = null, gender = null }: { age?: AgeBand | null; gender?: Gender | null }) {
  return (
    <div className="flex flex-col gap-5">
      <ChoiceChips name="ageBand" label={C.age} initial={age} cols="grid-cols-3" options={AGE_BANDS.map((v) => [v, C.ages[v]] as const)} />
      <ChoiceChips name="gender" label={C.gender} initial={gender} cols="grid-cols-3" options={GENDERS.map((v) => [v, C.genders[v]] as const)} />
      <p className="text-caption text-ink-muted">{C.demoWhy}</p>
    </div>
  );
}

export function Check({ name, children, checked, onChange, defaultChecked }: { name: string; children: React.ReactNode; checked?: boolean; onChange?: (v: boolean) => void; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
      <input type="checkbox" name={name} className="pk-check" checked={checked} defaultChecked={defaultChecked} onChange={onChange && ((e) => onChange(e.target.checked))} />
      <span>{children}</span>
    </label>
  );
}
