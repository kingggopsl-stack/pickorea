const nf = new Intl.NumberFormat("ko-KR");

export const fmt = (n: number) => nf.format(n);

/** "2시간 전" */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const s = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "방금";
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  return mmdd(iso);
}

/** "12.08" (한국 시간) */
export function mmdd(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
  return `${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}

const DAY = 86400 * 1000;
/** 한국 날짜 기준 일 수 (자정이 바뀌면 하루) */
function kstDay(t: number): number {
  return Math.floor((t + 9 * 3600 * 1000) / DAY);
}

/** 마감까지: "3일 남음" / "오늘 마감" / "마감" */
export function daysLeft(closesAt: string, now: Date = new Date()): string {
  const end = new Date(closesAt).getTime();
  if (end <= now.getTime()) return "마감";
  const d = kstDay(end) - kstDay(now.getTime());
  return d <= 0 ? "오늘 마감" : `${d}일 남음`;
}

/** 새 질문 메타: "오늘 열림 · 7일 공개" / "12.05 열림 · 7일 공개" */
export function openedLabel(opensAt: string, closesAt: string, now: Date = new Date()): string {
  const open = new Date(opensAt).getTime();
  const days = Math.max(1, Math.round((new Date(closesAt).getTime() - open) / DAY));
  const when = kstDay(open) === kstDay(now.getTime()) ? "오늘" : mmdd(opensAt);
  return `${when} 열림 · ${days}일 공개`;
}

/** 항목 표시명을 제목·부제로: "너의 의미 - 산울림" → ["너의 의미", "산울림"] */
export function splitItemName(name: string): [string, string | null] {
  const m = name.match(/^(.+?)\s+[-·–]\s+(.+)$/);
  return m ? [m[1], m[2]] : [name, null];
}

/** "2026.12.02" (한국 시간) */
export function ymd(date: Date = new Date()): string {
  const d = new Date(date.getTime() + 9 * 3600 * 1000);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** 모든 순위·카드에 붙는 집계 기준 문구 (spec §6) */
export function basisText(answerCount: number, date: Date = new Date()): string {
  return `Pickorea 참여자 답변 집계 · 답변 ${fmt(answerCount)}개 · ${ymd(date)} 기준`;
}

export const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/** 마감 시각 기준 TOP 공개 규칙 */
export const TOP_MIN_ANSWERS = 10;

/** 받침에 따라 조사 고르기: josa("음식", "이", "가") → "이" */
export function josa(word: string, withBatchim: string, without: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return without;
  return (c - 0xac00) % 28 > 0 ? withBatchim : without;
}

/** "최대 5곡", "최대 5개" */
export function maxLabel(max: number, noun: string): string {
  return ["곡", "권", "편"].includes(noun) ? `최대 ${max}${noun}` : `최대 ${max}개`;
}

/** "로/으로": 받침 없음·ㄹ받침 → 로, 그 밖의 받침 → 으로. 숫자는 읽는 소리로 (픽커 2481 → 로) */
export function josaRo(word: string): string {
  const last = word.trim().slice(-1);
  const digit: Record<string, string> = { "0": "으로", "1": "로", "2": "로", "3": "으로", "4": "로", "5": "로", "6": "으로", "7": "로", "8": "로", "9": "로" };
  if (last in digit) return digit[last];
  const c = last.charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return "로";
  const jong = (c - 0xac00) % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
}
