import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminPick, pickMaterial } from "@/lib/data/admin";
import { publishCheck, toPreview } from "@/lib/admin/pick";
import { CARD, PageHead } from "@/components/admin/ui";
import { PublishPick } from "@/components/admin/PickActions";
import { PickArticle } from "@/components/pick/PickArticle";

export const metadata: Metadata = { title: "코리아픽 미리보기" };

/** 저장한 글을 사이트 모양 그대로 보고 발행한다 */
export default async function PreviewPick({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const pick = await adminPick(Number((await params).id));
  if (!pick) notFound();
  if (pick.status === "published") redirect(`/admin/picks/${pick.id}`);
  const { count, top, quotes } = await pickMaterial(pick.question.id);
  const { blocks, warns } = publishCheck(pick, count, top);
  return (
    <>
      <PageHead title="미리보기" sub="아직 나만 볼 수 있어요. 답 수와 기준일은 발행할 때 다시 정해져요">
        <Link href={`/admin/picks/${pick.id}`} className="pk-btn pk-btn-outline">
          고치기
        </Link>
        <PublishPick id={pick.id} title={pick.title} disabled={blocks.length > 0} />
      </PageHead>
      {blocks.length + warns.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="발행 전 확인">
          {blocks.map((b) => (
            <li key={b} className="rounded-md bg-pick-soft px-4 py-3 text-body">
              <b>발행할 수 없어요</b> · {b}
            </li>
          ))}
          {warns.map((w) => (
            <li key={w} className="rounded-md bg-card-sunken px-4 py-3 text-body">
              확인 · {w}
            </li>
          ))}
        </ul>
      )}
      <div className={`${CARD} mx-auto w-full max-w-[480px] !bg-paper py-4`}>
        <PickArticle pick={toPreview(pick, count, top, quotes)} preview />
      </div>
    </>
  );
}
