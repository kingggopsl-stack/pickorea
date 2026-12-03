/** DB 함수가 던지는 오류 코드 → 화면 문구 (해요체) */
const MESSAGES: Record<string, string> = {
  question_not_found: "질문을 찾을 수 없어요",
  question_closed: "마감된 질문이에요",
  invalid_nickname: "닉네임은 2~12자로 적어주세요",
  note_too_long: "한마디는 60자까지예요",
  invalid_items: "항목을 하나 이상 적어주세요",
  item_too_long: "항목은 40자까지 적을 수 있어요",
  banned_content: "쓸 수 없는 표현이나 연락처·링크가 들어 있어요",
  answer_not_found: "답을 찾을 수 없어요",
};

export function errorMessage(e: unknown): string {
  const raw = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  for (const code of Object.keys(MESSAGES)) if (raw.includes(code)) return MESSAGES[code];
  return "잠시 후 다시 시도해 주세요";
}
