import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { canOfferLogin } from "@/lib/auth/member";
import { loadDone } from "@/lib/screens";
import { Done } from "@/components/screens/Done";

export const metadata: Metadata = { title: "취향 비교", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ edited?: string }> };

/** S4 취향 비교 (등록 완료) */
export default async function DonePage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const [data, canLogin] = await Promise.all([searchParams.then((q) => loadDone(id, q.edited === "1")), canOfferLogin()]);
  if (data === "no-question") notFound();
  if (data === "no-answer") redirect(`/q/${id}`);
  return <Done data={data} canLogin={canLogin} />;
}
