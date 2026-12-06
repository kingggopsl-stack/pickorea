"use server";

import { adminDb } from "@/lib/supabase/admin";
import { ensureDeviceId, ipHash, readDeviceId } from "@/lib/device";
import { findSimilarItem, getQuestion, searchItems } from "@/lib/data/queries";
import { answerSchema } from "@/lib/validation";
import { errorMessage } from "@/lib/errors";
import { normalizeItem } from "@/lib/normalize";
import { readVariant } from "@/lib/variant-server";
import type { SimilarItem, Suggestion } from "@/lib/data/types";

export type SubmitResult =
  | { ok: true; answerId: string; isEdit: boolean; pending: boolean; nickname: string }
  | { ok: false; error: string; field?: "items" | "nickname" | "note" };

/** 답변 등록·수정. v2: 닉네임 입력 없음 → 기기 자동 이름(픽커 1234)이 붙는다 */
export async function submitAnswer(input: { questionId: number; items: string[]; note?: string; nickname?: string }): Promise<SubmitResult> {
  const question = await getQuestion(Number(input.questionId));
  if (!question) return { ok: false, error: "질문을 찾을 수 없어요" };

  const parsed = answerSchema(question.max_items).safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path[0];
    return {
      ok: false,
      error: issue.message,
      field: field === "items" || field === "nickname" || field === "note" ? field : undefined,
    };
  }

  const deviceId = await ensureDeviceId();
  const { data, error } = await adminDb().rpc("submit_answer", {
    p_question_id: question.id,
    p_device_id: deviceId,
    p_ip_hash: await ipHash(),
    p_nickname: parsed.data.nickname ?? null,
    p_items: parsed.data.items,
    p_note: parsed.data.note,
    p_variant: await readVariant(),
  });
  if (error) return { ok: false, error: errorMessage(error) };
  const r = data as { answer_id: string; is_edit: boolean; pending: boolean; nickname: string };
  return { ok: true, answerId: r.answer_id, isEdit: r.is_edit, pending: r.pending, nickname: r.nickname };
}

export async function deleteAnswer(answerId: string): Promise<{ ok: boolean }> {
  const deviceId = await readDeviceId();
  if (!deviceId) return { ok: false };
  const { data, error } = await adminDb().rpc("delete_answer", { p_answer_id: answerId, p_device_id: deviceId });
  return { ok: !error && data === true };
}

/** A-04 자동완성: v2 는 1글자부터 (정리값 기준) */
export async function suggestItems(questionId: number, query: string): Promise<Suggestion[]> {
  if (normalizeItem(query).length < 1) return [];
  try {
    return await searchItems(Number(questionId), query.slice(0, 40));
  } catch {
    return [];
  }
}

/** A-05 유사 항목 안내: 정확히 같은 항목이 없고 유사도 0.6 이상인 표준 항목 */
export async function similarItem(questionId: number, text: string): Promise<SimilarItem | null> {
  if (normalizeItem(text).length < 2) return null;
  try {
    return await findSimilarItem(Number(questionId), text.slice(0, 40));
  } catch {
    return null;
  }
}
