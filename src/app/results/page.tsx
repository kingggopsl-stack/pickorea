import { permanentRedirect } from "next/navigation";
import { legacyResultsHref } from "@/lib/subnav";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** 옛 결과 탭 (v2.4) → 둘러보기 › 결과 나옴. 내가 답한 결과(?f=mine)는 내 페이지로 */
export default async function ResultsPage({ searchParams }: Props) {
  permanentRedirect(legacyResultsHref(await searchParams));
}
