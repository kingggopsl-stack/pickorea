import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminAnswerCounts, adminEditorPicks, adminQuestions } from "@/lib/data/admin";
import { catClass, CATEGORIES, CATEGORY_IDS } from "@/lib/categories";
import { isStatus, kstLabel, STATUSES, type Status } from "@/lib/admin/question";
import { fmt } from "@/lib/format";
import { CategoryChip, Chip } from "@/components/ui/Chip";
import { CARD, PageHead, Tabs } from "@/components/admin/ui";
import { StatusButtons } from "@/components/admin/StatusButtons";

export const metadata: Metadata = { title: "질문 관리" };

export default async function AdminQuestions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status: Status = isStatus(sp.s) ? sp.s : "open";
  const cat = CATEGORY_IDS.find((c) => c === sp.c) ?? null;
  const inCat = (await adminQuestions()).filter((q) => !cat || q.category === cat);
  const list = inCat.filter((q) => q.status === status);
  if (status === "scheduled") list.reverse(); // 가까운 날부터
  const ids = list.map((q) => q.id);
  const [counts, picks] = await Promise.all([adminAnswerCounts(ids), adminEditorPicks(ids)]);
  const href = (s: Status, c: string | null) => `/admin/questions?s=${s}${c ? `&c=${c}` : ""}`;

  return (
    <>
      <PageHead title="질문 관리" sub="시각은 모두 한국 시간이에요. 예약한 질문은 시작 시각에 저절로 열려요">
        <Link href="/admin/questions/today" className="pk-btn pk-btn-outline">
          오늘의 질문
        </Link>
        <Link href="/admin/questions/import" className="pk-btn pk-btn-outline">
          CSV 등록
        </Link>
        <Link href="/admin/questions/new" className="pk-btn pk-btn-primary">
          새 질문
        </Link>
      </PageHead>

      <Tabs
        items={(Object.keys(STATUSES) as Status[]).map((s) => ({
          href: href(s, cat),
          label: `${STATUSES[s]} ${inCat.filter((q) => q.status === s).length}`,
          on: s === status,
        }))}
      />
      <nav aria-label="카테고리" className="flex flex-wrap gap-x-4 text-caption text-ink-muted">
        {[null, ...CATEGORY_IDS].map((c) => (
          <Link key={c ?? "all"} href={href(status, c)} aria-current={c === cat ? "true" : undefined} className={`inline-flex min-h-11 items-center ${c === cat ? "text-ink underline" : ""}`}>
            {c ? CATEGORIES[c].name : "모든 카테고리"}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className={`${CARD} p-6 text-body text-ink-muted`}>{STATUSES[status]} 질문이 없어요</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((q) => (
            <li key={q.id} className={`${CARD} ${catClass(q.category)} flex flex-col gap-3 p-4 lg:flex-row lg:items-center`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-1">
                  <CategoryChip category={q.category} />
                  {q.featured_on && <Chip variant="sponsor">오늘의 질문 {q.featured_on.slice(5).replace("-", ".")}</Chip>}
                  {q.is_sponsored && <Chip variant="quiet">협찬</Chip>}
                  {q.korea_pick_candidate && <Chip variant="quiet">코리아픽 후보</Chip>}
                </div>
                <Link href={`/admin/questions/${q.id}`} className="mt-1 flex min-h-11 items-center text-title underline-offset-4 hover:underline">
                  {q.title}
                </Link>
                <p className="pk-num text-caption text-ink-muted">
                  {kstLabel(q.opens_at)} ~ {kstLabel(q.closes_at)} · 답변 {fmt(counts.get(q.id) ?? 0)}개 · 에디터 픽 {picks.get(q.id)?.items.length ?? 0}개
                </p>
              </div>
              <StatusButtons id={q.id} status={q.status} title={q.title} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
