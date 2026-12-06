import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { loadDone } from "@/lib/screens";
import { readVariant } from "@/lib/variant-server";
import { DoneA } from "@/components/variant-a/DoneA";
import { DoneC } from "@/components/variant-c/DoneC";

export const metadata: Metadata = { title: "취향 비교", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ edited?: string }> };

/** S4 취향 비교 (등록 완료) */
export default async function DonePage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const [data, variant] = await Promise.all([loadDone(id, (await searchParams).edited === "1"), readVariant()]);
  if (data === "no-question") notFound();
  if (data === "no-answer") redirect(`/q/${id}`);
  return variant === "C" ? <DoneC data={data} /> : <DoneA data={data} />;
}
