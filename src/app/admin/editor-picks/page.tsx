import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminEditorPicks, adminQuestions } from "@/lib/data/admin";
import { kstLabel, STATUSES } from "@/lib/admin/question";
import { CARD, PageHead, Tabs } from "@/components/admin/ui";
import { EditorPickRow } from "@/components/admin/EditorPickRow";

export const metadata: Metadata = { title: "에디터 픽" };

const VIEWS = { empty: "비어 있음", active: "진행 중 · 예약", closed: "마감" } as const;
type View = keyof typeof VIEWS;

export default async function EditorPicks({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requireAdmin();
  const { s } = await searchParams;
  const view: View = s === "active" || s === "closed" ? s : "empty";
  const all = (await adminQuestions()).reverse(); // 먼저 여는 순
  const active = all.filter((q) => q.status === "open" || q.status === "scheduled");
  const closed = all.filter((q) => q.status === "closed").reverse();
  const picks = await adminEditorPicks((view === "closed" ? closed : active).map((q) => q.id));
  const list = view === "closed" ? closed : view === "active" ? active : active.filter((q) => !picks.has(q.id));
  return (
    <>
      <PageHead title="에디터 픽" sub="운영자가 고른 답이에요. 사이트에는 '에디터 픽' 배지로 나오고 순위에는 들어가지 않아요" />
      <Tabs items={(Object.keys(VIEWS) as View[]).map((v) => ({ href: `/admin/editor-picks?s=${v}`, label: VIEWS[v], on: v === view }))} />
      {list.length === 0 && <p className={`${CARD} p-6 text-body text-ink-muted`}>{view === "empty" ? "모두 채웠어요" : "질문이 없어요"}</p>}
      {list.map((q) => (
        <EditorPickRow
          key={q.id}
          id={q.id}
          title={q.title}
          sub={`${STATUSES[q.status]} · ${kstLabel(q.opens_at)} ~ ${kstLabel(q.closes_at)}`}
          max={q.max_items}
          items={picks.get(q.id)?.items ?? []}
          note={picks.get(q.id)?.note ?? ""}
          hint={q.placeholder}
        />
      ))}
    </>
  );
}
