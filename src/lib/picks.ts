import { copy } from "./copy";
import type { PickCard, PickDetail, PickQuestion } from "./data/types";
import { isOpen } from "./data/types";

const ages: Record<string, string> = copy.member.ages;
const genders: Record<string, string> = { female: copy.member.genders.female, male: copy.member.genders.male };

/** 세그먼트 편의 집단 이름: "20대 남성 " (없으면 빈 글자) */
export function segmentLabel(segment: PickCard["segment"]): string {
  const parts = [ages[segment?.age_band ?? ""], genders[segment?.gender ?? ""]].filter(Boolean);
  return parts.length > 0 ? `${parts.join(" ")} ` : "";
}

type Who = Pick<PickCard, "pick_type" | "segment" | "sample_n">;

/** 카드 메타: "참여자 312명이 고른 결과" / "에디터가 고른 픽" */
export function pickByline(p: Who): string {
  return p.pick_type === "data" ? copy.pick.byResult(segmentLabel(p.segment), p.sample_n ?? 0) : copy.pick.byEditor;
}

/** "TOP 3" 이 두 줄로 갈라지지 않게 */
export const pickTitle = (title: string) => title.replace(/TOP (\d)/g, "TOP\u00a0$1");

/** DB 날짜 "2026-12-27" → "2026.12.27" */
export const pickDate = (asOf: string | null) => (asOf ? asOf.replaceAll("-", ".") : null);

/** [나도 적어보기]: 이어지는 질문이 열려 있으면 그것, 아니면 아직 열린 원래 질문. 둘 다 닫혔으면 없음 */
export function pickNext(p: Pick<PickDetail, "next" | "question">, now = Date.now()): { question: PickQuestion; kind: "next" | "same" } | null {
  if (p.next && isOpen(p.next, now)) return { question: p.next, kind: "next" };
  if (isOpen(p.question, now)) return { question: p.question, kind: "same" };
  return null;
}
