import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminChoices } from "@/lib/data/admin";
import { addDays, kstDate } from "@/lib/admin/question";
import { PageHead } from "@/components/admin/ui";
import { QuestionForm } from "@/components/admin/QuestionForm";

export const metadata: Metadata = { title: "새 질문" };

export default async function NewQuestion() {
  await requireAdmin();
  const choices = await adminChoices();
  const open = addDays(kstDate(), 1); // 내일 09:00 부터 7일
  return (
    <>
      <PageHead title="새 질문" sub="저장한 뒤에도 고칠 수 있어요" />
      <QuestionForm
        {...choices}
        value={{
          id: null, title: "", description: "", category: null, qtype: "taste", topicIds: [], seriesId: null, maxItems: 5, itemNoun: "항목",
          placeholder: "", opensAt: `${open}T09:00`, closesAt: `${addDays(open, 7)}T09:00`, sponsored: false, candidate: false,
        }}
      />
    </>
  );
}
