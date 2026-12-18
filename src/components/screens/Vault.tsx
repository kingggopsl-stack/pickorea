import Link from "@/components/ui/Link";
import { CATEGORIES, catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { daysLeft, fmt } from "@/lib/format";
import type { VaultData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { Nickname } from "./Nickname";
import type { VaultCard } from "./VaultLists";
import { MeView } from "./MeView";
import type { MeState } from "@/lib/subnav";

const DAY = 86400_000;

/** S6 내 페이지 (v2.4): 제목·설정 → 이 기기 저장 띠 → 칩 [내 리스트 n · 내 질문 · 취향 요약]. 내 리스트 = 옛 보관함(프로필·숫자 3개·리스트·아직 답하지 않은 질문) */
export function Vault({ data, initial, login }: { data: VaultData; initial: MeState; login: "member" | "offer" | "soon" }) {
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
  const profile = (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-card p-6" aria-label="프로필">
      {data.nickname && <Nickname initial={data.nickname} mode="profile" note={login === "member" ? copy.subnav.me.memberNote : undefined} />}
      <dl className={`grid grid-cols-3 gap-2 ${data.nickname ? "border-t border-card-sunken pt-4" : ""}`}>
        {stats.map(([label, n], i) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-caption text-ink-muted">{label}</dt>
            <dd className={`pk-num text-display ${i === 2 && n > 0 ? "text-pick-text" : ""}`}>{fmt(n)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  const unanswered =
    data.unanswered.length > 0 ? (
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
    ) : null;

  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <TrackView event="vault_view" params={{ lists: data.lists.length }} />
      <header className="flex h-14 items-center justify-between pr-2 pl-4">
        <h1 className="text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{copy.me.title}</h1>
        <Link className="pk-icon-btn" href="/me/settings" aria-label={copy.me.settings}>
          <Icon name="gear" size={22} />
        </Link>
      </header>
      {/* 로그인 전 한 줄 안내 (강제 팝업 없음). 회원에게는 나오지 않는다 */}
      {login !== "member" && (
        <p className="mx-4 mb-2 flex min-h-11 items-center justify-between gap-2 rounded-md border border-dashed border-[var(--line-dashed)] px-4 text-[13px] text-ink-muted" data-testid="device-only">
          <span>{copy.subnav.me.deviceOnly}</span>
          {login === "offer" ? (
            <Link href="/login?next=/me" className="inline-flex min-h-11 items-center font-semibold text-ink underline">
              {copy.subnav.me.login}
            </Link>
          ) : (
            <span>{copy.subnav.me.loginSoon}</span>
          )}
        </p>
      )}
      <MeView initial={initial} listCount={data.stats.questions} cards={cards} readyIds={data.readyIds} taste={data.taste} profile={profile} unanswered={unanswered} />
    </div>
  );
}
