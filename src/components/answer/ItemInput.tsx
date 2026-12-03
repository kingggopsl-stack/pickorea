"use client";

import { useEffect, useId, useRef, useState } from "react";
import { suggestItems } from "@/app/actions/answer";
import { normalizeItem } from "@/lib/normalize";
import { fmt } from "@/lib/format";
import { track } from "@/lib/analytics";
import type { Suggestion } from "@/lib/data/types";

type Props = {
  questionId: number;
  index: number;
  value: string;
  placeholder?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  onChange: (v: string) => void;
};

/** 항목 입력칸 (52px, 17px). 2글자부터 자동완성 최대 5개 + 언급 수, 마지막 줄 "'입력값' 그대로 쓰기" */
export function ItemInput({ questionId, index, value, placeholder, invalid, autoFocus, onChange }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(0);
  const reqRef = useRef(0);
  const skipNext = useRef(false);

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const q = value.trim();
    if (normalizeItem(q).length < 2) {
      setList([]);
      return;
    }
    const req = ++reqRef.current;
    const t = setTimeout(async () => {
      const res = await suggestItems(questionId, q);
      if (req !== reqRef.current) return;
      // 입력과 똑같은 항목만 있으면 굳이 메뉴를 띄우지 않는다
      const same = res.length === 1 && normalizeItem(res[0].display_name) === normalizeItem(q);
      setList(same ? [] : res);
      setActive(0);
    }, 200);
    return () => clearTimeout(t);
  }, [value, questionId]);

  const showMenu = open && list.length > 0;
  const rows = showMenu ? list.length + 1 : 0; // + "그대로 쓰기"

  function pick(s: Suggestion | null) {
    if (s) {
      skipNext.current = true;
      onChange(s.display_name);
      track("autocomplete_pick", { question_id: questionId, mentions: s.mentions });
    }
    setList([]);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showMenu) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % rows);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + rows) % rows);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(active < list.length ? list[active] : null);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="pk-field">
      <label htmlFor={id}>항목 {index + 1}</label>
      <input
        id={id}
        className={`pk-input ${open ? "is-active" : ""} ${invalid ? "is-error" : ""}`}
        value={value}
        placeholder={placeholder}
        maxLength={40}
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="next"
        role="combobox"
        aria-expanded={showMenu}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showMenu ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
      />
      {showMenu && (
        <ul className="pk-suggest" id={listId} role="listbox" aria-label="자동완성">
          {list.map((s, i) => (
            <li
              key={s.item_id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer ${i === active ? "is-active" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
            >
              {s.display_name} <small>{fmt(s.mentions)}명</small>
            </li>
          ))}
          <li
            id={`${listId}-${list.length}`}
            role="option"
            aria-selected={active === list.length}
            className={`pk-suggest-new cursor-pointer ${active === list.length ? "is-active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(null)}
          >
            &lsquo;{value.trim()}&rsquo; 그대로 쓰기
          </li>
        </ul>
      )}
    </div>
  );
}
