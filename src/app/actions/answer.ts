"use server";

import { adminDb } from "@/lib/supabase/admin";
import { ensureDeviceId, ipHash, readDeviceId } from "@/lib/device";
import { getQuestion, searchItems } from "@/lib/data/queries";
import { answerSchema } from "@/lib/validation";
import { errorMessage } from "@/lib/errors";
import { normalizeItem } from "@/lib/normalize";
import type { Suggestion } from "@/lib/data/types";

export type SubmitResult =
  | { ok: true; answerId: string; isEdit: boolean; pending: boolean }
  | { ok: false; error: string; field?: "items" | "nickname" | "note" };

export async function submitAnswer(input: {
  questionId: number;
  items: string[];
  note?: string;
  nickname: string;
}): Promise<SubmitResult> {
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
    p_nickname: parsed.data.nickname,
    p_items: parsed.data.items,
    p_note: parsed.data.note,
  });
  if (error) return { ok: false, error: errorMessage(error) };
  const r = data as { answer_id: string; is_edit: boolean; pending: boolean };
  return { ok: true, answerId: r.answer_id, isEdit: r.is_edit, pending: r.pending };
}

export async function deleteAnswer(answerId: string): Promise<{ ok: boolean }> {
  const deviceId = await readDeviceId();
  if (!deviceId) return { ok: false };
  const { data, error } = await adminDb().rpc("delete_answer", { p_answer_id: answerId, p_device_id: deviceId });
  return { ok: !error && data === true };
}

/** 자동완성: 2글자부터 (정리값 기준) */
export async function suggestItems(questionId: number, query: string): Promise<Suggestion[]> {
  if (normalizeItem(query).length < 2) return [];
  try {
    return await searchItems(Number(questionId), query.slice(0, 40));
  } catch {
    return [];
  }
}
