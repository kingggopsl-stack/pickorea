"use server";

import { adminDb } from "@/lib/supabase/admin";
import { ensureDeviceId } from "@/lib/device";
import { errorMessage } from "@/lib/errors";

export async function toggleLike(answerId: string): Promise<{ ok: true; liked: boolean; likeCount: number } | { ok: false; error: string }> {
  const deviceId = await ensureDeviceId();
  const { data, error } = await adminDb().rpc("toggle_like", { p_answer_id: answerId, p_device_id: deviceId });
  if (error) return { ok: false, error: errorMessage(error) };
  const r = data as { liked: boolean; like_count: number };
  return { ok: true, liked: r.liked, likeCount: r.like_count };
}

export async function reportAnswer(answerId: string, reason: string): Promise<{ ok: true; hidden: boolean } | { ok: false; error: string }> {
  const deviceId = await ensureDeviceId();
  const { data, error } = await adminDb().rpc("report_answer", {
    p_answer_id: answerId,
    p_device_id: deviceId,
    p_reason: reason.slice(0, 200),
  });
  if (error) return { ok: false, error: errorMessage(error) };
  return { ok: true, hidden: (data as { hidden: boolean }).hidden };
}
