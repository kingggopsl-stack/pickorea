import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminPick, adminQuestions, pickMaterial } from "@/lib/data/admin";
import { STATUSES } from "@/lib/admin/question";
import { PageHead } from "@/components/admin/ui";
import { PickEditor } from "@/components/admin/PickEditor";
import { PickManage } from "@/components/admin/PickActions";

export const metadata: Metadata = { title: "코리아픽 쓰기" };

export default async function EditPick({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const pick = await adminPick(Number((await params).id));
  if (!pick) notFound();
  const [material, questions] = await Promise.all([pickMaterial(pick.question.id), adminQuestions()]);
  const { id, status, published_at, question, next, slug, theme, title, subtitle, intro, pick_type, next_question_id, is_sponsored, sponsor_name, cover_url, surprise_items, items } = pick;
  const published = status === "published";
  const choices = questions
    .filter((q) => q.id !== question.id && (q.status === "open" || q.status === "scheduled"))
    .map((q) => ({ id: q.id, label: `${STATUSES[q.status]} · ${q.title}` }));
  if (next && !choices.some((c) => c.id === next.id)) choices.unshift({ id: next.id, label: `${STATUSES[next.status]} · ${next.title}` });
  return (
    <>
      <PageHead title={question.title} sub={`질문: ${STATUSES[question.status]} · 실제 답 ${material.count}개 · 코리아픽: ${published ? "발행됨" : "초안"}`}>
        {published && (
          <Link href={`/pick/${slug}`} className="pk-btn pk-btn-ghost !h-11" target="_blank">
            사이트에서 보기
          </Link>
        )}
        <PickManage id={id} title={title} published={published} />
      </PageHead>
      {/* 내리면 잠긴 칸이 풀려야 해서 폼을 새로 만든다 */}
      <PickEditor
        key={status}
        id={id}
        value={{ slug, theme, title, subtitle, intro, pick_type, next_question_id, is_sponsored, sponsor_name, cover_url, surprise_items, items }}
        published={published}
        slugLocked={published_at !== null}
        nextChoices={choices}
        {...material}
      />
    </>
  );
}
