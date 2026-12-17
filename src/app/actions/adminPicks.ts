"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authClient } from "@/lib/supabase/auth";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminError } from "@/lib/admin/errors";
import { adminPick, adminQuestion, pickMaterial } from "@/lib/data/admin";
import { defaultTheme, defaultTitle, emptyItem, PICK_BUCKET, PICK_MIN_ANSWERS, pickIssue, pickSchema, publishCheck, type PickDraft } from "@/lib/admin/pick";

/** 코리아픽 쓰기. 모두 관리자 세션으로 쓴다 (RLS is_admin()). 발행할 때 DB 트리거가 답 30개·숫자·기준일을 다시 정한다 */
export type PickResult = { ok?: string; error?: string };

async function session() {
  await requireAdmin();
  return authClient();
}
const refresh = () => revalidatePath("/", "layout");
const gone: PickResult = { error: "코리아픽을 찾을 수 없어요" };

const itemRow = (pick_id: number, i: PickDraft["items"][number], n: number) => ({
  pick_id, rank: n + 1, item_id: i.item_id, headline: i.headline, body: i.body || null, quote_answer_id: i.quote_answer_id, image_url: i.image_url, links: i.links,
});

/** 질문을 골라 초안을 만든다. 1~3위와 제목·유형을 미리 채운다 */
export async function createPick(questionId: number): Promise<PickResult> {
  const db = await session();
  const q = await adminQuestion(questionId);
  if (!q || (q.status !== "open" && q.status !== "closed")) return { error: "공개된 질문만 고를 수 있어요" };
  const { count, top } = await pickMaterial(q.id);
  const taken = await db.from("korea_picks").select("id").eq("question_id", q.id);
  if (taken.error) return { error: adminError(taken.error) };
  const pick_type = count >= PICK_MIN_ANSWERS ? "data" : "editor";
  const made = await db
    .from("korea_picks")
    .insert({
      question_id: q.id,
      slug: `pick-${q.id}${taken.data.length ? `-${Date.now().toString(36)}` : ""}`,
      title: defaultTitle(q.title, pick_type),
      theme: defaultTheme(q.category),
      pick_type,
      is_sponsored: false,
    })
    .select("id");
  if (made.error) return { error: adminError(made.error) };
  const id = (made.data[0] as { id: number }).id;
  if (top.length) {
    const { error } = await db.from("korea_pick_items").insert(top.slice(0, 3).map((r, n) => itemRow(id, emptyItem(r), n)));
    if (error) {
      await db.from("korea_picks").delete().eq("id", id); // 반쯤 만들어진 초안을 남기지 않는다
      return { error: adminError(error) };
    }
  }
  refresh();
  redirect(`/admin/picks/${id}`);
}

/**
 * 저장. 발행한 편은 글·사진·링크만 고친다: 순위와 기준은 발행할 때의 숫자와 묶여 있어 '내리기' 뒤에 바꾼다.
 * 주소는 한 번 발행하면 공유된 링크가 깨지지 않게 잠근다.
 */
export async function savePick(id: number, input: unknown): Promise<PickResult> {
  const db = await session();
  const now = await adminPick(id);
  if (!now) return gone;
  const parsed = pickSchema.safeParse(input);
  if (!parsed.success) return { error: pickIssue(parsed.error) };
  const v = parsed.data;
  if (now.published_at && v.slug !== now.slug) return { error: "한 번 발행한 편의 주소는 바꿀 수 없어요" };
  if (now.status === "published") {
    if (!v.theme) return { error: "유형을 골라 주세요" };
    if (v.pick_type !== now.pick_type || v.items.length !== now.items.length || v.items.map((i) => i.item_id).join() !== now.items.map((i) => i.item_id).join())
      return { error: "순위와 기준을 바꾸려면 먼저 내려 주세요" };
  }
  const { items, ...rest } = v;
  const nullable = { ...rest, subtitle: v.subtitle || null, intro: v.intro || null, sponsor_name: v.is_sponsored ? v.sponsor_name : null };
  const saved = await db.from("korea_picks").update(nullable).eq("id", id).select("id");
  if (saved.error) return { error: adminError(saved.error) };
  if (!saved.data.length) return gone;
  if (items.length) {
    const { error } = await db.from("korea_pick_items").upsert(items.map((i, n) => itemRow(id, i, n)), { onConflict: "pick_id,rank" });
    if (error) return { error: adminError(error) };
  }
  if (now.items.length > items.length) {
    const { error } = await db.from("korea_pick_items").delete().eq("pick_id", id).gt("rank", items.length);
    if (error) return { error: adminError(error) };
  }
  refresh();
  return { ok: now.status === "published" ? "저장했어요. 사이트에 바로 보여요" : "저장했어요" };
}

/** 발행·내리기. 발행할 때마다 답 수와 기준일을 그때 숫자로 다시 정한다 */
export async function setPickPublished(id: number, on: boolean): Promise<PickResult> {
  const db = await session();
  const pick = await adminPick(id);
  if (!pick) return gone;
  if (on) {
    const { count, top } = await pickMaterial(pick.question.id);
    const { blocks } = publishCheck(pick, count, top);
    if (blocks.length) return { error: blocks[0] };
  }
  const { data, error } = await db.from("korea_picks").update({ status: on ? "published" : "draft" }).eq("id", id).select("id");
  if (error) return { error: adminError(error) };
  if (!data.length) return gone;
  refresh();
  return { ok: on ? "발행했어요" : "내렸어요. 사이트에서 보이지 않아요" };
}

/** 초안만 지운다 */
export async function deletePick(id: number): Promise<PickResult> {
  const db = await session();
  const pick = await adminPick(id);
  if (!pick) return gone;
  if (pick.status !== "draft") return { error: "발행한 편은 먼저 내려 주세요" };
  const { error } = await db.from("korea_picks").delete().eq("id", id).eq("status", "draft");
  if (error) return { error: adminError(error) };
  refresh();
  redirect("/admin/picks");
}

const MAX_BYTES = 3 * 1024 * 1024;
/** 파일 이름·형식 표시는 믿지 않고 앞부분으로 확인한다 */
function imageType(b: Uint8Array): "jpeg" | "png" | "webp" | null {
  const at = (o: number, ...v: number[]) => v.every((x, i) => b[o + i] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return "jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return "png";
  return at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50) ? "webp" : null;
}

/** 사진 올리기. 브라우저가 줄여서 보낸다. 돌려준 주소는 저장을 눌러야 글에 붙는다 */
export async function uploadPickImage(form: FormData): Promise<{ url?: string; error?: string }> {
  const db = await session();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "사진을 골라 주세요" };
  if (file.size > MAX_BYTES) return { error: "사진이 너무 커요 (3MB까지)" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return { error: "JPG·PNG·WebP 사진만 올릴 수 있어요" };
  const bucket = db.storage.from(PICK_BUCKET);
  const path = `${crypto.randomUUID()}.${type === "jpeg" ? "jpg" : type}`;
  const { error } = await bucket.upload(path, bytes, { contentType: `image/${type}`, cacheControl: "31536000" });
  if (error) {
    console.error("pick image upload", error.message);
    return { error: /bucket not found/i.test(error.message) ? "사진 저장소가 아직 없어요. DB에 저장소를 먼저 만들어야 해요" : "사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요" };
  }
  return { url: bucket.getPublicUrl(path).data.publicUrl };
}
