"use client";

import { useEffect, useRef } from "react";
import type { CategoryId } from "@/lib/categories";
import { catClass } from "@/lib/categories";
import { track } from "@/lib/analytics";
import type { SubnavTab } from "@/lib/subnav";

export type SubnavItem<T extends string> = { id: T; label: string; cat?: CategoryId; badge?: number; badgeLabel?: string };

/**
 * v2.4 탭별 소메뉴 "칩 한 줄" (둘러보기·결과·내 페이지 공통). 탭 제목 바로 아래, 스크롤해도 위에 붙는다.
 * 가로로 넘기고 오른쪽 끝을 흐려 더 있음을 알린다. 소메뉴 안의 소메뉴는 두지 않는다 (정렬·상태는 SubnavLine).
 */
export function SubnavChips<T extends string>({
  tab,
  label,
  items,
  selected,
  onSelect,
}: {
  tab: SubnavTab;
  label: string;
  items: SubnavItem<T>[];
  selected: T;
  onSelect: (id: T) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  // 선택한 칩이 화면 밖이면 보이게 (가로만 움직인다)
  useEffect(() => {
    const el = rail.current;
    const chip = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !chip) return;
    const left = chip.offsetLeft - 16;
    const right = chip.offsetLeft + chip.offsetWidth + 32 - el.clientWidth;
    if (el.scrollLeft > left) el.scrollLeft = left;
    else if (el.scrollLeft < right) el.scrollLeft = right;
  }, [selected]);

  return (
    <div className="pk-subnav" data-subnav={tab}>
      <div ref={rail} role="tablist" aria-label={label} className="pk-subnav-rail">
        {items.map((it) => {
          const on = it.id === selected;
          return (
            <button
              key={it.id}
              type="button"
              role="tab"
              aria-selected={on}
              className={`pk-subnav-chip ${it.cat ? catClass(it.cat) : ""}`}
              onClick={() => {
                if (!on) {
                  track("subnav_click", { tab, chip: it.id });
                  onSelect(it.id);
                }
              }}
            >
              {it.cat && <i className="pk-subnav-dot" aria-hidden="true" />}
              {it.label}
              {it.badge != null && it.badge > 0 && (
                <b className="pk-subnav-badge pk-num" aria-label={it.badgeLabel}>
                  {it.badge}
                </b>
              )}
            </button>
          );
        })}
      </div>
      <span className="pk-subnav-fade" aria-hidden="true" />
    </div>
  );
}
