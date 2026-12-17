import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminChoices, adminEditorPicks, adminQuestion } from "@/lib/data/admin";
import { kstInput, STATUSES } from "@/lib/admin/question";
import { PageHead } from "@/components/admin/ui";
import { EditorPickRow } from "@/components/admin/EditorPickRow";
import { QuestionForm } from "@/components/admin/QuestionForm";
import { StatusButtons } from "@/components/admin/StatusButtons";

export const metadata: Metadata = { title: "질문 수정" };

export default async function EditQuestion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const [q, choices] = await Promise.all([adminQuestion(Number(id)), adminChoices()]);
  if (!q) notFound();
  const pick = (await adminEditorPicks([q.id])).get(q.id);
  const live = q.status === "open" || q.status === "closed";
  return (
    <>
      <PageHead title={q.title} sub={`상태: ${STATUSES[q.status]}`}>
        {live && (
          <Link href={`/q/${q.id}`} className="pk-btn pk-btn-ghost !h-11" target="_blank">
            사이트에서 보기
          </Link>
        )}
        <StatusButtons id={q.id} status={q.status} title={q.title} />
      </PageHead>
      {/* 지금 열기·마감으로 시각이 바뀌면 폼의 시각도 새로 읽는다 */}
      <QuestionForm
        key={q.status}
        {...choices}
        saved={saved === "1"}
        value={{
          id: q.id, title: q.title, description: q.description ?? "", category: q.category, qtype: q.qtype, topicIds: q.topicIds, seriesId: q.series_id,
          maxItems: q.max_items, itemNoun: q.item_noun, placeholder: q.placeholder ?? "", opensAt: kstInput(q.opens_at), closesAt: kstInput(q.closes_at),
          sponsored: q.is_sponsored, candidate: q.korea_pick_candidate,
        }}
      />
      <EditorPickRow key={`p${q.max_items}`} id={q.id} title="에디터 픽" max={q.max_items} items={pick?.items ?? []} note={pick?.note ?? ""} hint={q.placeholder} open />
    </>
  );
}
