import Link from "next/link";
import { catClass } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { fmt, timeAgo } from "@/lib/format";
import type { VaultData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { Chip } from "@/components/ui/Chip";
import { TrackView } from "@/components/ui/TrackView";
import { QuestionTags } from "@/components/question/QuestionTags";
import { DeleteAnswerButton } from "@/components/answer/DeleteAnswerButton";
import { NicknameA } from "./NicknameA";
import { QuestionCardA } from "./cards";

/** S6 나의 취향 보관함 (A안): 프로필 + 숫자 3개 → 내 리스트(항목별 현재 전체 언급 순위) → 아직 답하지 않은 질문 2개 */
export function VaultA({ data }: { data: VaultData }) {
  const stats = [
    [copy.vault.stats.questions, data.stats.questions],
    [copy.vault.stats.items, data.stats.items],
    [copy.vault.stats.shared, data.stats.shared],
  ] as const;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-4 pb-10">
      <TrackView event="vault_view" params={{ lists: data.lists.length }} />
      <header className="flex h-14 items-center gap-1 px-1">
        <Link className="pk-icon-btn" href="/" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <h1 className="text-title">{copy.vault.title}</h1>
      </header>

      <section className="mx-4 flex flex-col gap-4 rounded-lg border border-line bg-card p-5" aria-label="프로필">
        {data.nickname ? <NicknameA initial={data.nickname} mode="profile" /> : null}
        <p className="-mt-2 text-caption text-ink-muted">{copy.vault.deviceNote}</p>
        <dl className="grid grid-cols-3 border-t border-line pt-4">
          {stats.map(([label, n]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-caption text-ink-muted">{label}</dt>
              <dd className="pk-num text-display">{fmt(n)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <h2 className="px-4 pt-2 text-title">{copy.vault.myLists}</h2>
      {data.lists.length === 0 ? (
        <div className="mx-4 flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-5">
          <p className="text-body text-ink-muted">{copy.vault.empty}</p>
          <Link className="pk-btn pk-btn-primary pk-btn-sm" href="/">
            {copy.vault.goQuestions}
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3 px-4">
          {data.lists.map((a) => {
            const status = a.is_hidden ? copy.vault.hiddenChip : a.is_pending ? copy.vault.pendingChip : !a.open ? copy.home.closed : null;
            return (
              <li key={a.id} className={`pk-acard ${catClass(a.question.category)}`}>
                <div className="flex items-center gap-2">
                  <QuestionTags question={a.question} max={1} />
                  {status && <Chip variant="quiet">{status}</Chip>}
                  <span className="ml-auto text-caption text-ink-muted">{timeAgo(a.created_at)}</span>
                </div>
                <Link href={`/a/${a.id}`} className="text-title">
                  {a.question.title}
                </Link>
                <ul className="flex flex-col gap-1">
                  {a.ranks.map((r) => (
                    <li key={r.item_id} className="flex items-baseline justify-between gap-3">
                      <span className="text-body-lg">{r.raw_text}</span>
                      <span className="pk-num flex-none text-caption text-ink-muted">
                        {r.mentions <= 1 || r.rank == null ? copy.match.firstChip : `전체 언급 ${r.rank}위`}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  {a.open && (
                    <Link className="pk-btn pk-btn-outline pk-btn-sm" href={`/q/${a.question_id}?write=1`}>
                      {copy.vault.edit}
                    </Link>
                  )}
                  <DeleteAnswerButton answerId={a.id} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {data.unanswered.length > 0 && (
        <>
          <h2 className="px-4 pt-2 text-title">{copy.vault.unanswered}</h2>
          <div className="pk-feed pk-feed-narrow !max-w-none !pt-0">
            {data.unanswered.map((s) => (
              <QuestionCardA key={s.question.id} s={s} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
