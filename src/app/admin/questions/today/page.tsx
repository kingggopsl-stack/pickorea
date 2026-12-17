import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminQuestions } from "@/lib/data/admin";
import { addDays, kstDate, openOnDate } from "@/lib/admin/question";
import { CARD, PageHead } from "@/components/admin/ui";
import { FeaturedRow } from "@/components/admin/FeaturedRow";

export const metadata: Metadata = { title: "오늘의 질문" };
const DAYS = 14;

export default async function FeaturedPage() {
  await requireAdmin();
  const questions = await adminQuestions();
  const today = kstDate();
  return (
    <>
      <PageHead title="오늘의 질문" sub="날짜마다 하나씩 정해요. 비워 두거나 아직 열리지 않은 시간에는 홈이 열린 질문 중에서 골라요" />
      <ol className={CARD}>
        {Array.from({ length: DAYS }, (_, i) => addDays(today, i)).map((date, i) => {
          const current = questions.find((q) => q.featured_on === date && openOnDate(q, date))?.id ?? null;
          return (
            <FeaturedRow
              key={`${date}-${current}`}
              date={date}
              label={i === 0 ? "오늘" : i === 1 ? "내일" : null}
              current={current}
              options={questions.filter((q) => openOnDate(q, date)).map((q) => ({ id: q.id, title: q.title, on: q.featured_on }))}
            />
          );
        })}
      </ol>
    </>
  );
}
