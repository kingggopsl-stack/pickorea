import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminChoices } from "@/lib/data/admin";
import { PageHead } from "@/components/admin/ui";
import { CsvImport } from "@/components/admin/CsvImport";

export const metadata: Metadata = { title: "CSV 등록" };

export default async function ImportQuestions() {
  await requireAdmin();
  const { topics } = await adminChoices();
  return (
    <>
      <PageHead title="질문 CSV 등록" sub="파일을 고르면 먼저 검사해요. 등록 버튼을 누르기 전에는 저장되지 않아요" />
      <CsvImport topics={topics.map((t) => t.name)} />
    </>
  );
}
