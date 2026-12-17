"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authClient } from "@/lib/supabase/auth";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { adminError } from "@/lib/admin/errors";
import { checkRow, MAX_ROWS, type CsvValues } from "@/lib/admin/csv";
import { openOnDate, questionSchema, type Status } from "@/lib/admin/question";

/** 관리자 쓰기. 모두 requireAdmin 을 먼저 부르고, 로그인한 관리자의 세션으로 쓴다 (RLS·assert_admin 이 다시 확인) */
export type AdminResult = { ok?: string; error?: string; field?: string };

async function session() {
  await requireAdmin();
  return authClient();
}
const refresh = () => revalidatePath("/", "layout");
const validId = (id: unknown): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0;
const gone: AdminResult = { error: "질문을 찾을 수 없어요" };

/** 질문 만들기·수정. 새 질문은 초안으로 만든 뒤 주제까지 붙고 나서 공개한다 */
export async function saveQuestion(_prev: AdminResult, form: FormData): Promise<AdminResult> {
  const db = await session();
  const parsed = questionSchema.safeParse({ ...Object.fromEntries(form), topics: form.getAll("topics") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, field: String(issue.path[0]) };
  }
  const { topics, series, ...v } = parsed.data;
  const row = { ...v, topic_id: topics[0], series_id: series };
  const id = Number(form.get("id")) || null;
  const links = (qid: number) => topics.map((topic_id) => ({ question_id: qid, topic_id }));

  if (id) {
    const { data, error } = await db.from("questions").update(row).eq("id", id).select("id");
    if (error) return { error: adminError(error) };
    if (!data.length) return gone;
    const add = await db.from("question_topics").upsert(links(id), { onConflict: "question_id,topic_id", ignoreDuplicates: true });
    if (add.error) return { error: adminError(add.error) };
    const del = await db.from("question_topics").delete().eq("question_id", id).not("topic_id", "in", `(${topics.join(",")})`);
    if (del.error) return { error: adminError(del.error) };
    refresh();
    return { ok: "저장했어요" };
  }

  const made = await db.from("questions").insert({ ...row, status: "draft", is_published: false }).select("id");
  if (made.error) return { error: adminError(made.error) };
  const newId = (made.data[0] as { id: number }).id;
  let { error } = await db.from("question_topics").insert(links(newId));
  if (!error && form.get("publish") === "1") ({ error } = await db.from("questions").update({ status: "scheduled" }).eq("id", newId));
  if (error) {
    await db.from("questions").delete().eq("id", newId); // 반쯤 만들어진 질문을 남기지 않는다
    return { error: adminError(error) };
  }
  refresh();
  redirect(`/admin/questions/${newId}?saved=1`);
}

/** scheduled = 공개하기(시각에 맞춰 예약·진행·마감이 정해짐), open = 지금 열기, closed = 지금 마감, hidden = 숨기기 */
export async function setQuestionStatus(id: number, status: Exclude<Status, "draft">): Promise<AdminResult> {
  const db = await session();
  if (!validId(id) || !["scheduled", "open", "closed", "hidden"].includes(status)) return gone;
  const { data, error } = await db.from("questions").update({ status }).eq("id", id).select("id");
  if (error) return { error: adminError(error) };
  if (!data.length) return gone;
  refresh();
  return { ok: "바꿨어요" };
}

/** 오늘의 질문: 날짜마다 하나. questionId 가 null 이면 그 날짜를 비운다 */
export async function setFeatured(date: string, questionId: number | null): Promise<AdminResult> {
  const db = await session();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || (questionId !== null && !validId(questionId))) return { error: "날짜와 질문을 확인해 주세요" };
  if (questionId !== null) {
    const { data, error } = await db.from("questions").select("status, opens_at, closes_at").eq("id", questionId).maybeSingle();
    if (error) return { error: adminError(error) };
    if (!data) return gone;
    if (!openOnDate(data as { status: Status; opens_at: string; closes_at: string }, date)) return { error: "그날 열려 있지 않은 질문이에요" };
    // 새 질문을 먼저 넣고 앞의 것을 비운다. 중간에 멈춰도 그날이 비지 않는다
    const set = await db.from("questions").update({ featured_on: date }).eq("id", questionId);
    if (set.error) return { error: adminError(set.error) };
  }
  let clear = db.from("questions").update({ featured_on: null }).eq("featured_on", date);
  if (questionId !== null) clear = clear.neq("id", questionId);
  const { error } = await clear;
  if (error) return { error: adminError(error) };
  refresh();
  return { ok: questionId === null ? "비웠어요" : "지정했어요" };
}

/** CSV 등록. 한 줄이라도 틀리면 DB 함수가 전부 취소한다 */
export async function importQuestions(rows: CsvValues[]): Promise<AdminResult> {
  const db = await session();
  if (!Array.isArray(rows) || !rows.length || rows.length > MAX_ROWS) return { error: `질문은 1~${MAX_ROWS}개씩 올릴 수 있어요` };
  const { data: topics, error: topicError } = await db.from("topics").select("name");
  if (topicError) return { error: adminError(topicError) };
  const names = (topics as { name: string }[]).map((t) => t.name);
  const checked = rows.map((r) => checkRow(r ?? {}, names));
  const bad = checked.findIndex((r) => r.errors.length);
  if (bad >= 0) return { error: `${bad + 1}번째 질문: ${checked[bad].errors[0]}` };
  const { data, error } = await db.rpc("admin_import_questions", { p_rows: checked.map((r) => r.values) });
  if (error) return { error: adminError(error) };
  refresh();
  const { inserted, skipped } = data as { inserted: number; skipped: string[] };
  return { ok: `${inserted}개 등록했어요${skipped.length ? ` · 이미 있는 질문 ${skipped.length}개는 건너뛰었어요` : ""}` };
}

/** 에디터 픽 저장. 모두 비우면 지운다 */
export async function saveEditorPick(questionId: number, items: string[], note: string): Promise<AdminResult> {
  const db = await session();
  if (!validId(questionId) || !Array.isArray(items) || items.length > 10 || !items.every((x) => typeof x === "string") || typeof note !== "string") return gone;
  if (note.trim().length > 60) return { error: "한마디는 60자까지예요" };
  const { data, error } = await db.rpc("admin_save_editor_pick", { p_question_id: questionId, p_items: items, p_note: note });
  if (error) return { error: adminError(error) };
  refresh();
  return { ok: data ? "저장했어요" : "비웠어요" };
}
