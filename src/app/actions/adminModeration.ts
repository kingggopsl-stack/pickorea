"use server";

import { revalidatePath } from "next/cache";
import { authClient } from "@/lib/supabase/auth";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminError } from "@/lib/admin/errors";

/** 신고 처리·병합. 모두 관리자 세션으로 쓴다 (DB 함수의 assert_admin(), merge_candidates 의 RLS is_admin()) */
export type ModResult = { ok?: string; error?: string };

async function session() {
  await requireAdmin();
  return authClient();
}
const refresh = () => revalidatePath("/", "layout");

/** 답을 보이기(hidden = false) 또는 숨기기. 보류도 풀리고 처리한 것으로 남는다 */
export async function reviewAnswer(answerId: string, hidden: boolean): Promise<ModResult> {
  if (typeof answerId !== "string" || typeof hidden !== "boolean") return { error: "잘못된 요청이에요" };
  const db = await session();
  const { error } = await db.rpc("admin_review_answer", { p_answer_id: answerId, p_hidden: hidden });
  if (error) return { error: adminError(error) };
  refresh();
  return { ok: hidden ? "숨겼어요" : "보이게 했어요" };
}

/**
 * 병합 후보 결정. merged 로 바꾸면 DB 트리거가 언급이 적은 쪽을 많은 쪽으로 합친다 (되돌릴 수 없음).
 * kept = 따로 둠, pending = 따로 둔 것을 다시 검토 목록으로. 합친 쌍은 다시 바꾸지 않는다
 */
export async function decideMerge(id: number, status: "merged" | "kept" | "pending"): Promise<ModResult> {
  if (!Number.isInteger(id) || !["merged", "kept", "pending"].includes(status)) return { error: "잘못된 요청이에요" };
  const db = await session();
  const from = status === "pending" ? "kept" : "pending";
  const { data, error } = await db.from("merge_candidates").update({ status }).eq("id", id).eq("status", from).select("id");
  if (error) return { error: adminError(error) };
  if (!data?.length) return { error: "이미 처리된 후보예요. 새로고침해 주세요" };
  refresh();
  return { ok: status === "merged" ? "합쳤어요" : status === "kept" ? "따로 두었어요" : "다시 검토 목록에 올렸어요" };
}
