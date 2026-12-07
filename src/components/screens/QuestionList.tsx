import Link from "next/link";
import { CATEGORY_IDS, CATEGORIES } from "@/lib/categories";
import { copy } from "@/lib/copy";
import type { QuestionListData } from "@/lib/screens";
import { Icon } from "@/components/ui/Icon";
import { TrackView } from "@/components/ui/TrackView";
import { ListQuestionCard } from "./cards";

/** S8 질문 모음 (T-01): 이름 + 질문 수 → [진행 중] [결과 나옴] → 질문 카드. 0개면 "곧 새 질문이 열려요" + 다른 카테고리 */
export function QuestionList({ data }: { data: QuestionListData }) {
  const base = data.kind === "topic" ? `/t/${data.key}` : `/c/${data.key}`;
  const total = data.counts.open + data.counts.closed;
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-3 px-4 pb-10">
      <TrackView event="list_view" params={{ [data.kind]: data.key, status: data.status }} />
      <header className="grid h-14 grid-cols-[44px_1fr_44px] items-center">
        <Link className="pk-icon-btn" href="/" aria-label="뒤로">
          <Icon name="back" />
        </Link>
      </header>
      <div>
        <h1 className="text-title-lg !font-extrabold">{data.name}</h1>
        <p className="pk-num mt-0.5 text-caption text-ink-muted">{copy.list.count(total)}</p>
      </div>

      <nav className="rounded-[16px] border border-line bg-card p-1.5" aria-label="상태">
        <div className="grid grid-cols-2 gap-1">
          {(["open", "closed"] as const).map((st) => (
            <Link
              key={st}
              href={st === "open" ? base : `${base}?s=closed`}
              aria-current={st === data.status ? "page" : undefined}
              replace
              className={`flex h-10 items-center justify-center rounded-md text-[14px] font-bold ${st === data.status ? "bg-ink text-on-ink" : "text-ink-muted"}`}
            >
              {copy.list.tabs[st]} {data.counts[st]}
            </Link>
          ))}
        </div>
      </nav>

      {data.items.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {data.items.map((s) => (
            <li key={s.question.id}>
              <ListQuestionCard s={s} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col gap-4 rounded-lg border border-line bg-card p-6">
          <p className="text-title">{copy.list.empty}</p>
          <div>
            <p className="mb-2 text-caption !font-semibold text-ink-muted">{copy.list.others}</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_IDS.filter((c) => c !== data.key).map((c) => (
                <Link key={c} href={`/c/${c}`} className="pk-tag">
                  {CATEGORIES[c].name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
