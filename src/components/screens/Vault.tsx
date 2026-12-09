import Link from "next/link";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { daysLeft, fmt } from "@/lib/format";
import type { VaultData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { Nickname } from "./Nickname";
import { VaultLists, type VaultCard } from "./VaultLists";

const DAY = 86400_000;

/** S6 내 페이지 (v2.4, 옛 나의 취향 보관함): 프로필 + 숫자 3개 → 내 리스트(항목별 현재 전체 언급 순위) → 아직 답하지 않은 질문 2개 */
export function Vault({ data }: { data: VaultData }) {
  const now = Date.now();
  const cards: VaultCard[] = data.lists.map((a) => {
    const status = a.is_hidden
      ? copy.vault.hiddenChip
      : a.is_pending
        ? copy.vault.pendingChip
        : a.open
          ? copy.vault.statusOpen(daysLeft(a.question.closes_at))
          : copy.vault.statusClosed;
    const created = new Date(a.created_at).getTime();
    return {
      id: a.id,
      questionId: a.question_id,
      catClass: catClass(a.question.category),
      catName: CATEGORIES[a.question.category].name,
      title: a.question.title,
      open: a.open,
      status,
      closesAt: new Date(a.question.closes_at).getTime(),
      createdAt: created,
      meta: `${copy.vault.joined(Math.floor((now - created) / DAY))} · ${copy.vault.shared(a.shared)}`,
      shared: a.shared,
      items: a.ranks.map((r) => {
        const first = r.mentions <= 1 || r.rank == null;
        return {
          key: r.item_id,
          name: r.raw_text,
          rank: first ? copy.match.firstShort : copy.match.rankN(r.rank!),
          first,
          count: first ? copy.vault.alone : copy.result.people(r.mentions),
        };
      }),
    };
  });
  const stats = [
    [copy.vault.stats.questions, data.stats.questions],
    [copy.vault.stats.items, data.stats.items],
    [copy.vault.stats.shared, data.stats.shared],
  ] as const;
  return (
    <div className="mx-auto flex max-w-[480px] flex-col gap-3 px-4">
      <TrackView event="vault_view" params={{ lists: data.lists.length }} />
      <header className="-mr-2 flex h-14 items-center justify-between">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{copy.me.title}</h1>
        <Link className="pk-icon-btn" href="/me/settings" aria-label={copy.me.settings}>
          <Icon name="gear" size={22} />
        </Link>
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
        <VaultLists cards={cards} />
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
