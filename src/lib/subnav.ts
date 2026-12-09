/**
 * v2.4 탭별 소메뉴(칩 한 줄) 상태: 주소 query 해석·만들기와 세션 기억.
 * 잘못된 값은 무시하고 기본값을 쓴다. 서버·브라우저 양쪽에서 쓴다.
 */
import { CATEGORY_IDS, type CategoryId } from "./categories";

export type SubnavTab = "browse" | "results" | "me";

const isCat = (v: unknown): v is CategoryId => typeof v === "string" && (CATEGORY_IDS as readonly string[]).includes(v);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

type Q = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// ── 둘러보기 /c/[all|카테고리]?sort= ─────────────────────
export const BROWSE_SORTS = ["hot", "new", "closing"] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];
export type BrowseState = { c: CategoryId | "all"; sort: BrowseSort };

export function parseBrowse(path: string, q: Q): BrowseState {
  return { c: isCat(path) ? path : "all", sort: pick(one(q.sort), BROWSE_SORTS, "hot") };
}
export function browseHref(s: BrowseState): string {
  return `/c/${s.c}${s.sort === "hot" ? "" : `?sort=${s.sort}`}`;
}

// ── 결과 /results?f=&sort= ─────────────────────────────
export const RESULT_SORTS = ["new", "popular"] as const;
export type ResultSort = (typeof RESULT_SORTS)[number];
export type ResultFilter = "mine" | "all" | CategoryId;
export type ResultsState = { f: ResultFilter; sort: ResultSort };

export function parseResults(q: Q): ResultsState {
  // v2.4 첫 판의 ?chip=all 도 읽어 준다
  const f = one(q.f) ?? (one(q.chip) === "all" ? "all" : undefined);
  return { f: f === "all" || f === "mine" || isCat(f) ? f : "mine", sort: pick(one(q.sort), RESULT_SORTS, "new") };
}
export function resultsHref(s: ResultsState): string {
  const p = new URLSearchParams();
  if (s.f !== "mine") p.set("f", s.f);
  if (s.sort !== "new") p.set("sort", s.sort);
  const qs = p.toString();
  return `/results${qs ? `?${qs}` : ""}`;
}

// ── 내 페이지 /me?tab=&s=&sort= ────────────────────────
export const ME_TABS = ["list", "questions", "taste"] as const;
export type MeTab = (typeof ME_TABS)[number];
export const LIST_FILTERS = ["all", "open", "closed"] as const;
export type ListFilter = (typeof LIST_FILTERS)[number];
export const LIST_SORTS = ["recent", "overlap", "deadline"] as const;
export type ListSort = (typeof LIST_SORTS)[number];
export type MeState = { tab: MeTab; s: ListFilter; sort: ListSort };

export function parseMe(q: Q): MeState {
  return { tab: pick(one(q.tab), ME_TABS, "list"), s: pick(one(q.s), LIST_FILTERS, "all"), sort: pick(one(q.sort), LIST_SORTS, "recent") };
}
export function meHref(s: MeState): string {
  const p = new URLSearchParams();
  if (s.tab !== "list") p.set("tab", s.tab);
  if (s.tab === "list" && s.s !== "all") p.set("s", s.s);
  if (s.tab === "list" && s.sort !== "recent") p.set("sort", s.sort);
  const qs = p.toString();
  return `/me${qs ? `?${qs}` : ""}`;
}

// ── 세션 기억: 다른 탭에 갔다 하단 탭으로 돌아오면 마지막 칩·정렬 ──
const KEY = (tab: SubnavTab) => `pk_subnav:${tab}`;

export function rememberSubnav(tab: SubnavTab, href: string) {
  try {
    sessionStorage.setItem(KEY(tab), href);
  } catch {}
}

/** 하단 메뉴 링크용: 기억한 주소가 그 탭의 주소일 때만 쓴다 */
export function recalledSubnav(tab: SubnavTab): string | null {
  try {
    const v = sessionStorage.getItem(KEY(tab));
    const base = tab === "browse" ? "/c/" : tab === "results" ? "/results" : "/me";
    return v && v.startsWith(base) ? v : null;
  } catch {
    return null;
  }
}
