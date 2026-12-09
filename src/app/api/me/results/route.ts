import { NextResponse } from "next/server";
import { loadMyResultIds } from "@/lib/screens";

export const dynamic = "force-dynamic";

/** 하단 메뉴 결과 탭 빨간 점: 이 기기로 답한 질문 중 결과가 나온 질문 id (읽기 전용) */
export async function GET() {
  try {
    const ids = await loadMyResultIds();
    return NextResponse.json({ ids }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ ids: [] }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
