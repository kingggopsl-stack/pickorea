import { permanentRedirect } from "next/navigation";

/** v1 의 TOP 탭 주소 → v2 결과 탭 (이미 공유된 링크 유지) */
export default async function TopPage({ params }: { params: Promise<{ id: string }> }) {
  permanentRedirect(`/q/${(await params).id}/result`);
}
