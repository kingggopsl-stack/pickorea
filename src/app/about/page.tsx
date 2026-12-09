import type { Metadata } from "next";
import { copy } from "@/lib/copy";
import { About } from "@/components/screens/About";

export const metadata: Metadata = {
  title: { absolute: copy.about.metaTitle },
  description: copy.about.metaDescription,
  alternates: { canonical: "/about" },
  openGraph: { title: copy.about.metaTitle, description: copy.about.metaDescription, url: "/about", type: "website" },
  twitter: { card: "summary_large_image", title: copy.about.metaTitle, description: copy.about.metaDescription },
};

/** v2.4 서비스 소개. 하단 메뉴 없이 앱 안의 한 화면, 외부 링크로 바로 들어와도 같은 화면 */
export default function AboutPage() {
  return <About />;
}
