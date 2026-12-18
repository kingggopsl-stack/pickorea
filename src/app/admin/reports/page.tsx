import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminReports, type ReportRow } from "@/lib/data/admin";
import { kstLabel } from "@/lib/admin/question";
import { CARD, PageHead, Tabs } from "@/components/admin/ui";
import { ReviewButtons, ToggleHidden } from "@/components/admin/ModerationButtons";
import { NeedSql } from "@/components/admin/NeedSql";
import { Chip } from "@/components/ui/Chip";

export const metadata: Metadata = { title: "신고" };

const VIEWS = { open: "처리할 것", done: "처리한 것" } as const;
type View = keyof typeof VIEWS;

function state(r: ReportRow) {
  if (r.is_hidden) return r.reports >= 3 && !r.reviewed_at ? "신고 3건으로 숨겨짐" : "숨김";
  if (r.is_pending) return "보류 (하루에 너무 많이 써서 확인 대기)";
  return "사이트에 보이는 중";
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requireAdmin();
  const { s } = await searchParams;
  const view: View = s === "done" ? "done" : "open";
  const list = await adminReports(view);
  return (
    <>
      <PageHead title="신고" sub="신고 3건이면 자동으로 숨겨져요. 보이기·숨기기를 누르면 처리한 것으로 옮겨지고, 그 뒤 새 신고가 오면 다시 올라와요" />
      <Tabs items={(Object.keys(VIEWS) as View[]).map((v) => ({ href: `/admin/reports?s=${v}`, label: VIEWS[v], on: v === view }))} />
      {list === null && <NeedSql />}
      {list?.length === 0 && <p className={`${CARD} p-6 text-body text-ink-muted`}>{view === "open" ? "처리할 신고가 없어요" : "아직 처리한 신고가 없어요"}</p>}
      <ul className="flex flex-col gap-2">
        {list?.map((r) => (
          <li key={r.answer_id} className={`${CARD} flex flex-col gap-3 p-4 lg:flex-row lg:items-center`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-1">
                <Chip variant={r.is_hidden ? "mine" : "quiet"}>{state(r)}</Chip>
                {r.reports > 0 && <Chip variant="quiet">신고 {r.reports}건</Chip>}
                {r.source === "editor" && <Chip variant="quiet">에디터 픽</Chip>}
              </div>
              <Link href={`/q/${r.question_id}`} className="mt-1 flex min-h-11 items-center text-caption text-ink-muted underline-offset-4 hover:underline">
                {r.question_title}
              </Link>
              <p className="text-body-lg break-words">{r.items.join(" · ")}</p>
              {r.note && <p className="mt-1 text-body break-words">“{r.note}”</p>}
              <p className="pk-num mt-1 text-caption text-ink-muted">
                {r.nickname} · {kstLabel(r.created_at)} 작성
                {r.last_reported_at && ` · 마지막 신고 ${kstLabel(r.last_reported_at)}`}
                {view === "done" && r.reviewed_at && ` · ${kstLabel(r.reviewed_at)} 처리`}
              </p>
              {r.reasons.length > 0 && <p className="mt-1 text-caption break-words">신고 사유: {r.reasons.join(" / ")}</p>}
            </div>
            {view === "open" ? <ReviewButtons id={r.answer_id} hidden={r.is_hidden} pending={r.is_pending} /> : <ToggleHidden id={r.answer_id} hidden={r.is_hidden} />}
          </li>
        ))}
      </ul>
    </>
  );
}
