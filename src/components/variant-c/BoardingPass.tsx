import { coverOf } from "@/lib/covers";
import { copy } from "@/lib/copy";
import { basisText, fmt } from "@/lib/format";
import type { ResultData } from "@/lib/screens";
import { Perf } from "./Ticket";

/** BoardingPass (C안 결과): "질문 → 가장 많이 겹친 선택" 한 줄, 커버 위 큰 "1", TOP 목록(막대가 80ms 간격으로 차오름) */
export function BoardingPass({ data }: { data: ResultData }) {
  const { question: q, count, top, first, myItemIds } = data;
  if (!first) return null;
  const max = top[0]?.mentions ?? 1;
  return (
    <article className="c-ticket pb-2">
      <div className="c-ticket-cover !aspect-[16/10]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverOf(q)} alt="" />
        <span className="c-tag">{copy.result.topPick}</span>
        <span className="c-num absolute bottom-0 left-4 text-[140px] text-white drop-shadow-[0_4px_16px_rgba(0,0,0,.25)]">1</span>
      </div>
      <div className="flex items-center gap-2 px-[22px] pt-4">
        <span className="c-muted min-w-0 flex-1 truncate text-[13px] font-bold">{q.title}</span>
        <span aria-hidden="true">→</span>
      </div>
      <p className="c-q px-[22px] pt-1">{first.display_name}</p>
      <p className="c-num px-[22px] pt-1 text-[15px] !tracking-normal text-[#1F4BFF]">{copy.result.ofTotal(count, first.mentions)}</p>
      <Perf />
      <h2 className="c-label c-muted px-[22px] pb-2">{copy.result.top10}</h2>
      <ol className="flex flex-col gap-3 px-[22px]">
        {top.map((r, i) => {
          const mine = myItemIds.has(r.item_id);
          return (
            <li key={r.item_id} className={`grid grid-cols-[32px_1fr_auto] items-center gap-x-3 gap-y-1 ${mine ? "-mx-3 rounded-[12px] bg-[#FFE4E1] px-3 py-1" : ""}`}>
              <span className={`c-num row-span-2 ${i < 3 ? "text-[30px]" : "text-[20px]"}`}>{r.rank}</span>
              <span className="text-[16px] font-bold">
                {r.display_name}
                {mine && <span className="c-tag c-tag-mine ml-1 !h-5 align-[2px]">내 답</span>}
              </span>
              <span className="c-num text-[13px] !tracking-normal text-[#5C5C5C]">{copy.result.people(r.mentions)}</span>
              <div className={`c-bar col-span-2 ${mine ? "is-mine" : ""}`}>
                <span style={{ width: `${Math.max(4, Math.round((r.mentions / max) * 100))}%`, animationDelay: `${i * 80}ms` }} />
              </div>
            </li>
          );
        })}
      </ol>
      <p className="c-muted px-[22px] pt-4 pb-3 text-[12px] font-semibold">{basisText(count)}</p>
      <span className="sr-only">답변 {fmt(count)}개</span>
    </article>
  );
}
