"use client";

import { useId, useState } from "react";
import { copy } from "@/lib/copy";
import { useItemSuggest } from "@/hooks/useItemSuggest";
import { Icon } from "@/components/ui/Icon";

type Props = {
  questionId: number;
  index: number;
  value: string;
  placeholder?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  removable?: boolean;
  onChange: (v: string) => void;
  onRemove?: () => void;
};

/** 항목 입력칸 (A안, 52px·17px). 1글자부터 자동완성 + 유사 항목 안내 카드 */
export function ItemFieldA({ questionId, index, value, placeholder, invalid, autoFocus, removable, onChange, onRemove }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const s = useItemSuggest(questionId, value);
  const showMenu = focused && s.list.length > 0;
  const rows = showMenu ? s.list.length + 1 : 0;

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
      if (active < s.list.length) s.pick(s.list[active], onChange);
      else s.clear();
    } else if (e.key === "Escape") {
      s.clear();
    }
  }

  return (
    <div className="pk-field">
      <label htmlFor={id} className="sr-only">
        항목 {index + 1}
      </label>
      <div className="relative">
        <input
          id={id}
          className={`pk-input ${focused ? "is-active" : ""} ${invalid ? "is-error" : ""} ${removable ? "!pr-12" : ""}`}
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
            setActive(0);
            setFocused(true); // 입력 중이면 포커스 상태 (focus 이벤트를 놓친 경우 대비)
          }}
          onFocus={() => setFocused(true)}
          onBlur={() =>
            setTimeout(() => {
              setFocused(false);
              s.checkSimilar();
            }, 120)
          }
          onKeyDown={onKeyDown}
        />
        {removable && (
          <button type="button" className="pk-icon-btn absolute top-1 right-1 text-ink-muted" aria-label={`항목 ${index + 1} 지우기`} onClick={onRemove}>
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      {showMenu && (
        <ul className="pk-suggest" id={listId} role="listbox" aria-label="자동완성">
          {s.list.map((it, i) => (
            <li
              key={it.item_id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer ${i === active ? "is-active" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => s.pick(it, onChange)}
            >
              {it.display_name} <small>{copy.compose.people(it.mentions)}</small>
            </li>
          ))}
          <li
            id={`${listId}-${s.list.length}`}
            role="option"
            aria-selected={active === s.list.length}
            className={`pk-suggest-new cursor-pointer ${active === s.list.length ? "is-active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => s.clear()}
          >
            {copy.compose.keepAsIs(value.trim())}
          </li>
        </ul>
      )}
      {s.similar && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-card-sunken p-4" role="status">
          <p className="text-body">
            {copy.compose.similarAsk(s.similar.display_name)} <span className="text-caption text-ink-muted">{copy.compose.people(s.similar.mentions)}</span>
          </p>
          <div className="flex gap-2">
            <button type="button" className="pk-btn pk-btn-primary pk-btn-sm" onClick={() => s.acceptSimilar(onChange)}>
              {copy.compose.similarUse}
            </button>
            <button type="button" className="pk-btn pk-btn-outline pk-btn-sm" onClick={s.keepAsIs}>
              {copy.compose.similarKeep}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
