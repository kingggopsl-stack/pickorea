import Link from "next/link";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt } from "@/lib/format";
import type { VaultData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { ListMenu } from "@/components/answer/ListMenu";
import { Nickname } from "./Nickname";

/** S6 나의 취향 보관함: 프로필 + 숫자 3개 → 내 리스트(항목별 현재 전체 언급 순위) → 아직 답하지 않은 질문 2개 */
export function Vault({ data }: { data: VaultData }) {
  const stats = [
    [copy.vault.stats.questions, data.stats.questions],
    [copy.vault.stats.items, data.stats.items],
    [copy.vault.stats.shared, data.stats.shared],
  ] as const;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-3 px-4 pb-10">
      <TrackView event="vault_view" params={{ lists: data.lists.length }} />
      <header className="grid h-14 grid-cols-[44px_1fr_44px] items-center">
        <Link className="pk-icon-btn" href="/" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <h1 className="text-center text-label !font-bold">{copy.vault.title}</h1>
      </header>

      <section className="flex flex-col gap-4 rounded-lg border border-line bg-card p-6" aria-label="프로필">
        {data.nickname ? <Nickname initial={data.nickname} mode="profile" note={copy.vault.deviceNote} /> : <p className="text-caption text-ink-muted">{copy.vault.deviceNote}</p>}
        <dl className="grid grid-cols-3 gap-2 border-t border-card-sunken pt-4">
          {stats.map(([label, n], i) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-caption text-ink-muted">{label}</dt>
              <dd className={`pk-num text-display ${i === 2 && n > 0 ? "text-pick-text" : ""}`}>{fmt(n)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <h2 className="mt-3 text-title">{copy.vault.myLists}</h2>
      {data.lists.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-5">
          <p className="text-body text-ink-muted">{copy.vault.empty}</p>
          <Link className="pk-btn pk-btn-primary pk-btn-sm" href="/">
            {copy.vault.goQuestions}
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.lists.map((a) => {
            const status = a.is_hidden ? copy.vault.hiddenChip : a.is_pending ? copy.vault.pendingChip : a.open ? copy.home.inProgress : copy.home.closed;
            return (
              <li key={a.id} className="flex flex-col gap-2.5 rounded-lg border border-line bg-card p-5">
                <div className="flex items-center justify-between text-caption text-ink-muted">
                  <span>
                    {CATEGORIES[a.question.category].name} · {status}
                  </span>
                  <ListMenu answerId={a.id} editHref={a.open ? `/q/${a.question_id}?write=1` : null} />
                </div>
                <Link href={`/a/${a.id}`} className="text-[17px] font-bold leading-6">
                  {a.question.title}
                </Link>
                <ul>
                  {a.ranks.map((r) => (
                    <li key={r.item_id} className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="text-[16px] font-semibold">{r.raw_text}</span>
                      <span className="pk-num flex-none text-caption text-ink-muted">
                        {r.mentions <= 1 || r.rank == null ? copy.match.firstChip : copy.match.itemRankShort(r.rank)}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}

      {data.unanswered.length > 0 && (
        <>
          <h2 className="mt-3 text-title">{copy.vault.unanswered}</h2>
          <div className="grid grid-cols-2 gap-3">
            {data.unanswered.map((s, i) => (
              <Link
                key={s.question.id}
                href={`/q/${s.question.id}?write=1`}
                className={`${catClass(s.question.category)} flex min-h-[150px] flex-col gap-2.5 rounded-lg border p-5 ${i === 0 ? "border-transparent bg-cat-soft" : "border-line bg-card"}`}
              >
                <span className="text-caption !font-semibold">{CATEGORIES[s.question.category].name}</span>
                <b className="text-[16px] leading-[22px]">{s.question.title}</b>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
