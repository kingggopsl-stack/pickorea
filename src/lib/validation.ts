import { z } from "zod";

export const LIMITS = { itemMax: 40, noteMax: 60, nickMin: 2, nickMax: 12, itemsMax: 5 } as const;

export const nicknameSchema = z
  .string()
  .trim()
  .min(LIMITS.nickMin, `닉네임은 ${LIMITS.nickMin}~${LIMITS.nickMax}자로 적어주세요`)
  .max(LIMITS.nickMax, `닉네임은 ${LIMITS.nickMin}~${LIMITS.nickMax}자로 적어주세요`);

export function answerSchema(maxItems: number = LIMITS.itemsMax) {
  return z.object({
    questionId: z.coerce.number().int().positive(),
    // v2: 닉네임은 등록 때 받지 않는다 (기기 자동 이름). 주면 검사만 한다
    nickname: nicknameSchema.optional(),
    items: z
      .array(z.string().trim().max(LIMITS.itemMax, `항목은 ${LIMITS.itemMax}자까지 적을 수 있어요`))
      .transform((xs) => xs.filter((x) => x.length > 0))
      .pipe(
        z
          .array(z.string())
          .min(1, "항목을 하나 이상 적어주세요")
          .max(maxItems, `항목은 ${maxItems}개까지 적을 수 있어요`),
      ),
    note: z
      .string()
      .trim()
      .max(LIMITS.noteMax, `한마디는 ${LIMITS.noteMax}자까지예요`)
      .optional()
      .transform((v) => (v ? v : null)),
  });
}

export type AnswerInput = z.infer<ReturnType<typeof answerSchema>>;
