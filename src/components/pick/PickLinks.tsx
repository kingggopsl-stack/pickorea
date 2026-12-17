"use client";

import { copy } from "@/lib/copy";
import { track } from "@/lib/analytics";
import type { PickLink } from "@/lib/data/types";

/** 정보·제휴 링크 버튼. 새 창으로 열고, 제휴는 칩과 rel="sponsored" 로 밝힌다 */
export function PickLinks({ links, slug, rank }: { links: PickLink[]; slug: string; rank: number }) {
  if (links.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => {
        const aff = l.kind === "affiliate";
        return (
          <a
            key={l.url}
            href={l.url}
            target="_blank"
            rel={aff ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-line bg-card px-4 text-[14px] font-bold"
            onClick={() => track("pick_link_click", { kind: l.kind, slug, rank })}
          >
            {l.label}
            {aff && <span className="inline-flex h-5 items-center rounded-pill bg-card-sunken px-1.5 text-micro !font-bold text-ink-muted">{copy.pick.affiliate}</span>}
          </a>
        );
      })}
    </div>
  );
}
