/**
 * 표기 통일 정리값. DB 함수 public.normalize_item() 과 같은 규칙이어야 한다.
 * NFC → 앞뒤 공백 제거 → 영문 소문자 → 공백·특수문자(· - ( )) 제거
 */
export function normalizeItem(text: string): string {
  return text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[\s\u00a0\u3000\u00b7\u30fb\u2027()\-]+/g, "");
}
