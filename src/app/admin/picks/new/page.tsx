import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminAnswerCounts, adminPicks, adminQuestions } from "@/lib/data/admin";
import { PICK_MIN_ANSWERS } from "@/lib/admin/pick";
import { kstLabel } from "@/lib/admin/question";
import { catClass } from "@/lib/categories";
import { fmt } from "@/lib/format";
import { CategoryChip, Chip } from "@/components/ui/Chip";
import { CARD, PageHead, Tabs } from "@/components/admin/ui";
import { StartPick } from "@/components/admin/PickActions";

export const metadata: Metadata = { title: "새 코리아픽" };

/** 질문 고르기: 코리아픽 후보 먼저, 그다음 답이 많은 순 */
export default async function NewPick({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requireAdmin();
  const status = (await searchParams).s === "open" ? "open" : "closed";
  const [questions, picks] = await Promise.all([adminQuestions(), adminPicks()]);
  const list = questions.filter((q) => q.status === status);
  const counts = await adminAnswerCounts(list.map((q) => q.id));
  const n = (id: number) => counts.get(id) ?? 0;
  list.sort((a, b) => Number(b.korea_pick_candidate) - Number(a.korea_pick_candidate) || n(b.id) - n(a.id));
  const used = new Set(picks.map((p) => p.question.id));
  return (
    <>
      <PageHead title="새 코리아픽" sub="질문을 고르면 제목과 1~3위가 채워진 초안이 만들어져요" />
      <Tabs
        items={[
          { href: "/admin/picks/new", label: "마감된 질문", on: status === "closed" },
          { href: "/admin/picks/new?s=open", label: "진행 중", on: status === "open" },
        ]}
      />
      {status === "open" && <p className="text-body text-ink-muted">글을 미리 써 둘 수 있어요. 참여자 편은 질문이 마감된 뒤에 발행할 수 있어요</p>}
      {!list.length && <p className={`${CARD} p-6 text-body text-ink-muted`}>질문이 없어요</p>}
      <ul className="flex flex-col gap-2">
        {list.map((q) => (
          <li key={q.id} className={`${CARD} ${catClass(q.category)} flex flex-col gap-3 p-4 sm:flex-row sm:items-center`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-1">
                <CategoryChip category={q.category} />
                {q.korea_pick_candidate && <Chip variant="sponsor">코리아픽 후보</Chip>}
                {used.has(q.id) && <Chip variant="quiet">이미 쓴 질문</Chip>}
              </div>
              <h2 className="mt-2 text-title">{q.title}</h2>
              <p className="pk-num text-caption text-ink-muted">
                {kstLabel(q.closes_at)} 마감 · 실제 답 {fmt(n(q.id))}개 · {n(q.id) >= PICK_MIN_ANSWERS ? "참여자 편 가능" : "에디터 편만 가능"}
              </p>
            </div>
            <StartPick questionId={q.id} again={used.has(q.id)} />
          </li>
        ))}
      </ul>
    </>
  );
}
