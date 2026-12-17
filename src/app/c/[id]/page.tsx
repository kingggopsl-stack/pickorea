import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CATEGORY_IDS } from "@/lib/categories";
import { copy } from "@/lib/copy";
import { loadBrowse, loadClosed } from "@/lib/screens";
import { closedHref, parseBrowse, parseBrowseStatus, parseClosed } from "@/lib/subnav";
import { Browse, BrowseClosed } from "@/components/screens/Browse";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: copy.subnav.browse.title };

/** S8 둘러보기: /c/all · /c/<카테고리> (?sort=hot|new|closing), 결과 나옴은 ?status=closed(&sort=new|popular) */
export default async function BrowsePage({ params, searchParams }: Props) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (id !== "all" && !(CATEGORY_IDS as readonly string[]).includes(id)) notFound();
  // 옛 "결과 나옴" 주소
  if (q.s === "closed") permanentRedirect(closedHref(parseClosed(id, {})));
  if (parseBrowseStatus(q) === "closed") return <BrowseClosed data={await loadClosed()} initial={parseClosed(id, q)} />;
  return <Browse data={await loadBrowse()} initial={parseBrowse(id, q)} />;
}
