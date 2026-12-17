import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { copy } from "@/lib/copy";
import { getPick } from "@/lib/data/queries";
import { pickByline } from "@/lib/picks";
import { PickArticle } from "@/components/pick/PickArticle";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPick(slug);
  if (!p) return { title: copy.pick.title, robots: { index: false } };
  const description = p.subtitle ?? p.intro ?? pickByline(p);
  const url = `/pick/${p.slug}`;
  return {
    title: p.title,
    description,
    alternates: { canonical: url },
    openGraph: { title: p.title, description, url, type: "article", ...(p.cover_url ? { images: [p.cover_url] } : {}) },
  };
}

/** 코리아픽 상세 */
export default async function PickDetailPage({ params }: Props) {
  const p = await getPick((await params).slug);
  if (!p) notFound();
  return <PickArticle pick={p} />;
}
