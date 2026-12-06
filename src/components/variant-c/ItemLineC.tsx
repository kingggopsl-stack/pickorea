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

/** 항목 줄 (C안): 01, 02… 번호 + 밑줄 입력, 자동완성은 티켓 안 연한 파란 상자 */
export function ItemLineC({ questionId, index, value, placeholder, invalid, autoFocus, removable, onChange, onRemove }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const [focused, setFocused] = useState(false);
  const s = useItemSuggest(questionId, value);
  const showMenu = focused && s.list.length > 0;

  return (
    <div className="flex flex-col">
      <div className="flex items-end gap-3">
        <label htmlFor={id} className="c-num w-8 flex-none pb-2.5 text-[22px] text-[#1F4BFF]">
          {String(index + 1).padStart(2, "0")}
        </label>
        <div className="relative flex-1">
          <input
            id={id}
            className={`c-line-input ${invalid ? "is-error" : ""}`}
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
            aria-invalid={invalid || undefined}
            onChange={(e) => {
              onChange(e.target.value);
              setFocused(true); // 입력 중이면 포커스 상태 (focus 이벤트를 놓친 경우 대비)
            }}
            onFocus={() => setFocused(true)}
            onBlur={() =>
              setTimeout(() => {
                setFocused(false);
                s.checkSimilar();
              }, 120)
            }
            onKeyDown={(e) => e.key === "Escape" && s.clear()}
          />
          {removable && (
            <button type="button" className="absolute right-0 bottom-1 flex h-11 w-9 items-center justify-center text-[#5C5C5C]" aria-label={`항목 ${index + 1} 지우기`} onClick={onRemove}>
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      </div>
      {showMenu && (
        <ul className="c-suggest ml-11" id={listId} role="listbox" aria-label="자동완성">
          {s.list.map((it) => (
            <li key={it.item_id} role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => s.pick(it, onChange)}>
              {it.display_name} <small>{copy.compose.people(it.mentions)}</small>
            </li>
          ))}
          <li role="option" aria-selected={false} className="c-muted !font-semibold" onMouseDown={(e) => e.preventDefault()} onClick={() => s.clear()}>
            {copy.compose.keepAsIs(value.trim())}
          </li>
        </ul>
      )}
      {s.similar && (
        <div className="mt-2 ml-11 flex flex-col gap-2 rounded-[14px] bg-[#EEF1FF] p-3" role="status">
          <p className="text-[15px] font-bold">{copy.compose.similarAsk(s.similar.display_name)}</p>
          <div className="flex gap-2">
            <button type="button" className="c-btn c-btn-ink !h-11 !text-[14px]" onClick={() => s.acceptSimilar(onChange)}>
              {copy.compose.similarUse}
            </button>
            <button type="button" className="c-btn c-btn-line !h-11 !text-[14px]" onClick={s.keepAsIs}>
              {copy.compose.similarKeep}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
