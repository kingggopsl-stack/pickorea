/**
 * 새 결과 빨간 점 (v3 는 내 페이지 탭): 내가 답한 질문 중 결과가 나왔는데 내 리스트에서 아직 안 본 것.
 * 로그인이 없어 "본 질문 id" 는 이 기기 저장소(localStorage)에 둔다.
 */
export const SEEN_KEY = "pk_results_seen";
export const READY_CACHE_KEY = "pk_results_ready";
/** 본 것으로 저장하면 이 이벤트로 하단 메뉴가 점을 다시 계산한다 */
export const SEEN_EVENT = "pk:results-seen";

/** ready 중 seen 에 없는 질문 id */
export function unseenIds(ready: readonly number[], seen: readonly number[]): number[] {
  const s = new Set(seen);
  return ready.filter((id) => !s.has(id));
}

/** seen 에 ready 를 더한 목록 (오래된 것부터 버려 최대 200개) */
export function mergeSeen(seen: readonly number[], ready: readonly number[]): number[] {
  const out = [...seen];
  const s = new Set(seen);
  for (const id of ready) if (!s.has(id)) out.push(id);
  return out.slice(-200);
}

export function readSeen(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  } catch {
    return [];
  }
}

/** 내 페이지 › 내 리스트를 열면 부른다: 지금 나온 내 결과를 모두 본 것으로 */
export function markSeen(ready: readonly number[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(mergeSeen(readSeen(), ready)));
    sessionStorage.setItem(READY_CACHE_KEY, JSON.stringify({ at: Date.now(), ids: ready }));
  } catch {
    /* 저장소를 못 쓰면 점이 남을 뿐 */
  }
  window.dispatchEvent(new Event(SEEN_EVENT));
}
