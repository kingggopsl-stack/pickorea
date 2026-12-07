/**
 * 표기 통일 정리값(norm_key). DB 함수 public.normalize_item() 과 같은 규칙이어야 한다.
 * NFC → 앞뒤 공백 제거 → 전각 영숫자·기호(U+FF01–FF5E)를 반각으로 → 영문 소문자
 * → 공백·특수문자(· - ( ) [ ]) 제거
 * NFKC 는 쓰지 않는다: 호환 자모(ㅅㅂ 등)까지 바뀌어 금칙어 검사가 어긋난다.
 */
export function normalizeItem(text: string): string {
  return text
    .normalize("NFC")
    .trim()
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toLowerCase()
    .replace(/[\s 　·・‧()[\]\-]+/g, "");
}
