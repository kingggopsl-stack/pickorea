import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CATEGORY_IDS } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { loadBrowse } from "@/lib/screens";
import { parseBrowse } from "@/lib/subnav";
import { Browse } from "@/components/screens/Browse";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: copy.subnav.browse.title };

/** S8 둘러보기: /c/all · /c/<카테고리> (?sort=hot|new|closing). 칩은 화면 안에서 바꾸고 주소만 맞춘다 */
export default async function BrowsePage({ params, searchParams }: Props) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (id !== "all" && !(CATEGORY_IDS as readonly string[]).includes(id)) notFound();
  // 옛 "결과 나옴" 탭(?s=closed): 마감된 질문은 결과 탭에서 본다
  if (q.s === "closed") permanentRedirect(id === "all" ? "/results?f=all" : `/results?f=${id}`);
  const data = await loadBrowse();
  return <Browse data={data} initial={parseBrowse(id, q)} />;
}
