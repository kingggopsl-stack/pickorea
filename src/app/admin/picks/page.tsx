import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminPicks } from "@/lib/data/admin";
import { THEME_NAMES } from "@/lib/admin/pick";
import { kstLabel } from "@/lib/admin/question";
import { fmt } from "@/lib/format";
import { CARD, PageHead } from "@/components/admin/ui";
import { PickManage } from "@/components/admin/PickActions";
import { PickCover } from "@/components/pick/PickCover";
import { Chip } from "@/components/ui/Chip";

export const metadata: Metadata = { title: "코리아픽" };

export default async function AdminPicks() {
  await requireAdmin();
  const all = await adminPicks();
  const groups = [
    { name: "쓰고 있는 초안", list: all.filter((p) => p.status === "draft") },
    { name: "발행한 편", list: all.filter((p) => p.status === "published") },
  ].filter((g) => g.list.length);
  return (
    <>
      <PageHead title="코리아픽" sub="마감된 질문의 1~3위에 이야기를 더해요. 실제 답이 30개가 안 되면 '에디터가 고른 픽'으로 내요">
        <Link href="/admin/picks/new" className="pk-btn pk-btn-primary">
          새 코리아픽
        </Link>
      </PageHead>
      {!all.length && <p className={`${CARD} p-6 text-body text-ink-muted`}>아직 쓴 편이 없어요. 새 코리아픽에서 질문을 골라 주세요</p>}
      {groups.map((g) => (
        <section key={g.name} className="flex flex-col gap-2">
          <h2 className="text-title">
            {g.name} {g.list.length}
          </h2>
          <ul className="flex flex-col gap-2">
            {g.list.map((p) => (
              <li key={p.id} className={`${CARD} flex flex-col gap-3 p-4 sm:flex-row sm:items-center`}>
                <PickCover url={p.cover_url} category={p.question.category} className="h-16 w-24 flex-none rounded-md" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1">
                    <Chip variant="quiet">{p.pick_type === "data" ? "참여자 편" : "에디터 편"}</Chip>
                    {p.theme && <Chip variant="quiet">{THEME_NAMES[p.theme]}</Chip>}
                    {p.is_sponsored && <Chip variant="sponsor">협찬</Chip>}
                  </div>
                  <Link href={`/admin/picks/${p.id}`} className="flex min-h-11 items-center text-title underline-offset-4 hover:underline">
                    {p.title}
                  </Link>
                  <p className="pk-num text-caption text-ink-muted">
                    {p.question.title}
                    {p.status === "published" && ` · ${kstLabel(p.published_at!)} 발행${p.pick_type === "data" ? ` · 참여자 ${fmt(p.sample_n ?? 0)}명` : ""}`}
                  </p>
                </div>
                <PickManage id={p.id} title={p.title} published={p.status === "published"} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
