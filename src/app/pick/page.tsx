import type { Metadata } from "next";
import { copy } from "@/lib/copy";
import { listPicks } from "@/lib/data/queries";
import { parsePick } from "@/lib/subnav";
import { PickList } from "@/components/pick/PickList";

export const metadata: Metadata = { title: copy.pick.title, description: copy.pick.metaDescription, alternates: { canonical: "/pick" } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** 코리아픽 목록 (?theme=travel|food|product|content) */
export default async function PickPage({ searchParams }: Props) {
  const [q, picks] = await Promise.all([searchParams, listPicks()]);
  return <PickList picks={picks} initial={parsePick(q)} />;
}
