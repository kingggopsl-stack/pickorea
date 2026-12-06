import Link from "next/link";
import { copy } from "@/lib/copy";
import { fmt, mmdd } from "@/lib/format";
import type { VaultData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { DeleteAnswerButton } from "@/components/answer/DeleteAnswerButton";
import { Perf, TicketCover } from "./Ticket";
import { NicknameC } from "./NicknameC";

/** S6 보관함 (C안): 숫자 3개를 티켓 정보 칸처럼, 내 리스트를 받은 티켓 묶음처럼 세로로 */
export function VaultC({ data }: { data: VaultData }) {
  const stats = [
    [copy.vault.stats.questions, data.stats.questions],
    [copy.vault.stats.items, data.stats.items],
    [copy.vault.stats.shared, data.stats.shared],
  ] as const;
  return (
    <div className="c-root pb-10">
      <TrackView event="vault_view" params={{ lists: data.lists.length }} />
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 px-4">
        <header className="flex h-14 items-center gap-2">
          <Link className="c-icon-btn" href="/" aria-label="뒤로">
            <Icon name="back" />
          </Link>
          <h1 className="text-[18px] font-extrabold tracking-[-0.03em]">{copy.vault.title}</h1>
        </header>

        <section className="c-ticket pt-5" aria-label="프로필">
          <div className="flex flex-col gap-1 px-[22px]">
            {data.nickname && <NicknameC initial={data.nickname} mode="profile" />}
            <p className="c-muted text-[13px] font-bold">{copy.vault.deviceNote}</p>
          </div>
          <Perf />
          <dl className="grid grid-cols-3 gap-2 px-[22px] pb-5">
            {stats.map(([label, n]) => (
              <div key={label}>
                <dt className="c-label c-muted">{label}</dt>
                <dd className="c-num pt-1 text-[44px]">{fmt(n)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <h2 className="c-label c-on-blue-muted px-1 pt-2">{copy.vault.myLists}</h2>
        {data.lists.length === 0 ? (
          <div className="c-mini flex flex-col items-start gap-3 p-5">
            <p className="text-[15px] font-bold">{copy.vault.empty}</p>
            <Link className="c-btn c-btn-ink !h-11" href="/">
              {copy.vault.goQuestions}
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.lists.map((a) => {
              const status = a.is_hidden ? copy.vault.hiddenChip : a.is_pending ? copy.vault.pendingChip : !a.open ? copy.home.closed : null;
              return (
                <li key={a.id} className="c-ticket pb-3">
                  <TicketCover question={a.question} tag={status ?? undefined} />
                  <Link href={`/a/${a.id}`} className="block px-[22px] pt-3 text-[18px] font-extrabold tracking-[-0.04em]">
                    {a.question.title}
                  </Link>
                  <Perf />
                  <ul className="flex flex-col gap-1.5 px-[22px]">
                    {a.ranks.map((r, i) => (
                      <li key={r.item_id} className="flex items-baseline gap-2">
                        <span className="c-num text-[15px] text-[#1F4BFF]">{String(i + 1).padStart(2, "0")}</span>
                        <span className="c-item flex-1 !text-[16px]">{r.raw_text}</span>
                        <span className="c-muted flex-none text-[12px] font-bold">
                          {r.mentions <= 1 || r.rank == null ? copy.match.firstChip : `전체 언급 ${r.rank}위`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center gap-2 px-[22px] pt-3">
                    {a.open && (
                      <Link className="c-btn c-btn-line !h-10 !px-4 !text-[13px]" href={`/q/${a.question_id}?write=1`}>
                        {copy.vault.edit}
                      </Link>
                    )}
                    <DeleteAnswerButton answerId={a.id} />
                    <span className="c-muted ml-auto text-[12px] font-bold">{mmdd(a.created_at)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {data.unanswered.length > 0 && (
          <>
            <h2 className="c-label c-on-blue-muted px-1 pt-2">{copy.vault.unanswered}</h2>
            {data.unanswered.map((s) => (
              <Link key={s.question.id} href={`/q/${s.question.id}?write=1`} className="c-mini flex items-center justify-between gap-3 px-5 py-4">
                <span className="text-[16px] font-extrabold tracking-[-0.03em]">{s.question.title}</span>
                <span className="c-tag c-tag-lime flex-none">{copy.home.answerOne}</span>
              </Link>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
