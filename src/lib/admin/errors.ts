import { errorMessage } from "@/lib/errors";

const MESSAGES: Record<string, string> = {
  forbidden: "관리자 권한이 없어요. 다시 로그인해 주세요",
  "row-level security": "관리자 권한이 없어요. 다시 로그인해 주세요",
  "JWT expired": "로그인이 만료됐어요. 새로고침해 주세요",
  question_not_open_yet: "아직 열리지 않은 질문이라 마감할 수 없어요. 숨기기를 써 주세요",
  korea_picks_slug_key: "이미 쓰고 있는 주소예요. 다른 주소를 적어 주세요",
  not_enough_answers: "실제 답이 30개가 안 돼요. '에디터가 고른 픽'으로 바꿔 주세요",
  pick_items_required: "순위 항목을 하나 이상 넣어 주세요",
  too_many_topics: "주제는 3개까지예요",
  answer_not_found: "답을 찾을 수 없어요. 지워졌을 수 있어요",
  different_questions: "다른 질문의 항목은 합칠 수 없어요",
};

/** 관리자 화면 오류. CSV 등록은 "row 3: ..." 이라 몇 번째 질문인지 함께 보여 준다 */
export function adminError(e: unknown): string {
  const raw = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  const row = raw.match(/^row (\d+): /);
  const topic = raw.match(/unknown_topic: (.+)$/);
  const code = Object.keys(MESSAGES).find((k) => raw.includes(k));
  const text = topic ? `없는 주제: ${topic[1]}` : code ? MESSAGES[code] : errorMessage(e);
  return row ? `${row[1]}번째 질문: ${text}` : text;
}
