/** 임시 워드마크: 소문자 pickorea + 레드 점 (최소 16px) */
export function Wordmark({ size = 24 }: { size?: number }) {
  return (
    <span className="pk-wordmark" style={{ fontSize: Math.max(16, size) }}>
      pickorea<i />
    </span>
  );
}
