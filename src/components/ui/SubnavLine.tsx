"use client";

import { Fragment } from "react";
import { track } from "@/lib/analytics";
import type { SubnavTab } from "@/lib/subnav";

type Options<T extends string> = { label: string; options: { id: T; label: string }[]; selected: T; onSelect: (id: T) => void };

function Choices<T extends string>({ tab, group }: { tab: SubnavTab; group: Options<T> }) {
  return (
    <span role="group" aria-label={group.label} className="flex items-center">
      {group.options.map((o, i) => (
        <Fragment key={o.id}>
          {i > 0 && (
            <span className="px-1" aria-hidden="true">
              ·
            </span>
          )}
          <button
            type="button"
            aria-pressed={o.id === group.selected}
            className={`inline-flex min-h-8 items-center ${o.id === group.selected ? "font-extrabold text-ink" : "font-medium"}`}
            onClick={() => {
              if (o.id === group.selected) return;
              track("subnav_sort", { tab, sort: o.id });
              group.onSelect(o.id);
            }}
          >
            {o.label}
          </button>
        </Fragment>
      ))}
    </span>
  );
}

/** 칩 아래 작은 글자 줄 (13px): 왼쪽 개수 또는 상태, 오른쪽 정렬. 선택된 것만 굵게 */
export function SubnavLine<L extends string, R extends string>({
  tab,
  count,
  left,
  right,
}: {
  tab: SubnavTab;
  count?: string;
  left?: Options<L>;
  right: Options<R>;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 pt-2 text-[13px] leading-[18px] text-ink-muted">
      {left ? <Choices tab={tab} group={left} /> : <span className="pk-num" aria-live="polite">{count}</span>}
      <Choices tab={tab} group={right} />
    </div>
  );
}
