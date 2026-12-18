import Link from "next/link";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminDashboard, CATEGORY_MIN, type Metric } from "@/lib/data/admin";
import { CATEGORIES, catClass } from "@/lib/categories";
import { fmt } from "@/lib/format";
import { CARD, PageHead } from "@/components/admin/ui";

const METRICS: [keyof Omit<Metric, "day">, string][] = [
  ["answers", "답변"],
  ["participants", "참여한 사람"],
  ["new_devices", "처음 온 기기"],
  ["new_members", "새 회원"],
];

function diff(n: number, before: number) {
  const d = n - before;
  return d === 0 ? "어제와 같아요" : `어제보다 ${d > 0 ? "+" : "-"}${fmt(Math.abs(d))}`;
}

type Todo = { text: string; urgent?: boolean; href?: string; action?: string };

/** 관리자 첫 화면: 오늘 지표, 할 일, 최근 7일, 카테고리별 열린 질문 */
export default async function AdminHome() {
  await requireAdmin();
  const d = await adminDashboard();
  const max = Math.max(1, ...d.days.map((x) => x.answers));
  const todo: Todo[] = [];
  if (!d.featuredToday) todo.push({ text: "오늘의 질문이 비어 있어요", urgent: true, href: "/admin/questions/today", action: "지정" });
  if (!d.featuredTomorrow) todo.push({ text: "내일 오늘의 질문이 비어 있어요", urgent: true, href: "/admin/questions/today", action: "지정" });
  todo.push({
    text: d.scheduled ? `예약된 질문 ${d.scheduled}개 · 새 질문이 열리는 날 ${d.scheduledDays}일` : "예약된 질문이 없어요",
    urgent: d.scheduledDays < 3,
    href: "/admin/questions/import",
    action: "등록",
  });
  if (d.emptyPicks) todo.push({ text: `에디터 픽이 없는 질문 ${d.emptyPicks}개`, href: "/admin/editor-picks?s=empty", action: "입력" });
  if (d.pickCandidates) todo.push({ text: `코리아픽을 쓸 수 있는 마감 질문 ${d.pickCandidates}개`, href: "/admin/picks/new", action: "쓰기" });
  if (d.pickDrafts) todo.push({ text: `쓰고 있는 코리아픽 ${d.pickDrafts}편`, href: "/admin/picks", action: "이어 쓰기" });
  if (d.reports) todo.push({ text: `신고·보류 확인 ${d.reports}건`, urgent: true, href: "/admin/reports", action: "보기" });
  if (d.merges) todo.push({ text: `합칠지 볼 답변 항목 ${d.merges}쌍`, href: "/admin/merges", action: "정리" });

  return (
    <>
      <PageHead title="오늘" sub={`${d.today.replaceAll("-", ".")} · 실제 답만 세고 에디터 픽은 빼요`}>
        <Link href="/admin/questions/new" className="pk-btn pk-btn-primary">
          새 질문 만들기
        </Link>
      </PageHead>

      <section aria-label="오늘 지표" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {METRICS.map(([k, label]) => (
          <div key={k} className={`${CARD} p-5`}>
            <p className="text-caption text-ink-muted">{label}</p>
            <p className="pk-num text-display">{fmt(d.now[k])}</p>
            <p className="text-caption text-ink-muted">{diff(d.now[k], d.yesterday[k])}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className={`${CARD} p-5`}>
          <h2 className="text-title">오늘 할 일</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {todo.map((t) => (
              <li key={t.text} className={`flex min-h-11 items-center gap-3 rounded-md px-4 py-1 text-body ${t.urgent ? "bg-pick-soft" : "bg-card-sunken"}`}>
                <span className="flex-1">{t.text}</span>
                {t.href && (
                  <Link href={t.href} className="inline-flex min-h-11 items-center text-label underline">
                    {t.action}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className={`${CARD} p-5`}>
          <h2 className="text-title">최근 7일 답변</h2>
          <ol className="mt-4 flex h-[180px] items-end gap-2 lg:h-[260px]">
            {d.days.map((x, i) => {
              const last = i === d.days.length - 1;
              return (
                <li key={x.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="pk-num text-caption">{fmt(x.answers)}</span>
                  <span className={`w-full rounded-t-sm ${last ? "bg-ink" : "bg-ink-faint"}`} style={{ height: `${(x.answers / max) * 70}%`, minHeight: 2 }} />
                  <span className="pk-num text-caption text-ink-muted">{last ? "오늘" : x.day!.slice(5).replace("-", ".")}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <section className={`${CARD} p-5`}>
        <h2 className="text-title">카테고리별 열린 질문</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {d.openBy.map(({ id, count }) => (
            <li key={id} className={`${catClass(id)} rounded-md bg-cat-soft p-4`}>
              <p className="text-caption">{CATEGORIES[id].name}</p>
              <p className="pk-num text-title-lg">{count}</p>
              <p className="text-caption">{count < CATEGORY_MIN ? `기준 ${CATEGORY_MIN}개보다 적어요` : "충분해요"}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
