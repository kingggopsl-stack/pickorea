"use server";

import { revalidatePath } from "next/cache";
import { adminDb } from "@/lib/supabase/admin";
import { ensureDeviceId } from "@/lib/device";
import { errorMessage } from "@/lib/errors";
import { nicknameSchema } from "@/lib/validation";

/** A-02 닉네임 변경: 기기당 1개. 이 기기의 답변 표시 이름도 함께 바뀐다 */
export async function setNickname(nickname: string): Promise<{ ok: true; nickname: string } | { ok: false; error: string }> {
  const parsed = nicknameSchema.safeParse(nickname);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const deviceId = await ensureDeviceId();
  const { data, error } = await adminDb().rpc("set_nickname", { p_device_id: deviceId, p_nickname: parsed.data });
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, nickname: data as string };
}
