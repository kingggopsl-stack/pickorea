import { z } from "zod";
import { nicknameSchema } from "@/lib/validation";

export const AGE_BANDS = ["14_19", "20s", "30s", "40s", "50s", "60p"] as const;
export const GENDERS = ["female", "male", "none"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export type Gender = (typeof GENDERS)[number];

const choice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), z.enum(values, "목록에서 골라 주세요").nullable());
// 체크하지 않은 칸은 폼에서 아예 빠진다
const check = z.unknown().optional().transform((v) => v === "on");

const info = { ageBand: choice(AGE_BANDS), gender: choice(GENDERS), marketing: check };
/** 연령대나 성별을 알려 준 경우에만 집단별 집계에 쓴다 */
const withDemo = <T extends { ageBand: AgeBand | null; gender: Gender | null }>(v: T) => ({
  ...v,
  consentDemo: v.ageBand !== null || v.gender === "female" || v.gender === "male",
});

/** 설정에서 고치는 선택 정보 */
export const memberInfoSchema = z.object(info).transform(withDemo);

/** /welcome 가입 */
export const signupSchema = z
  .object({
    nickname: nicknameSchema,
    over14: z.literal("on", "만 14세 이상만 가입할 수 있어요"),
    terms: z.literal("on", "이용약관과 개인정보처리방침에 동의해 주세요"),
    ...info,
  })
  .transform(withDemo);
