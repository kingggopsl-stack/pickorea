/**
 * v2.4 탭별 소메뉴(칩 한 줄) 상태: 주소 query 해석·만들기와 세션 기억.
 * 잘못된 값은 무시하고 기본값을 쓴다. 서버·브라우저 양쪽에서 쓴다.
 */
import { CATEGORY_IDS, type CategoryId } from "./categories";

export type SubnavTab = "browse" | "pick" | "me";

const isCat = (v: unknown): v is CategoryId => typeof v === "string" && (CATEGORY_IDS as readonly string[]).includes(v);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

type Q = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// ── 둘러보기 /c/[all|카테고리]?status=closed&sort= ───────
export const BROWSE_STATUS = ["open", "closed"] as const;
export type BrowseStatus = (typeof BROWSE_STATUS)[number];
export const BROWSE_SORTS = ["hot", "new", "closing"] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];
export type BrowseState = { c: CategoryId | "all"; sort: BrowseSort };

export function parseBrowse(path: string, q: Q): BrowseState {
  return { c: isCat(path) ? path : "all", sort: pick(one(q.sort), BROWSE_SORTS, "hot") };
}
export function browseHref(s: BrowseState): string {
  return `/c/${s.c}${s.sort === "hot" ? "" : `?sort=${s.sort}`}`;
}
export function parseBrowseStatus(q: Q): BrowseStatus {
  return pick(one(q.status), BROWSE_STATUS, "open");
}

/** 둘러보기 › 결과 나옴 (옛 결과 탭) */
export const CLOSED_SORTS = ["new", "popular"] as const;
export type ClosedSort = (typeof CLOSED_SORTS)[number];
export type ClosedState = { c: CategoryId | "all"; sort: ClosedSort };

export function parseClosed(path: string, q: Q): ClosedState {
  return { c: isCat(path) ? path : "all", sort: pick(one(q.sort), CLOSED_SORTS, "new") };
}
export function closedHref(s: ClosedState): string {
  return `/c/${s.c}?status=closed${s.sort === "new" ? "" : `&sort=${s.sort}`}`;
}

/** 옛 결과 탭 /results?f=mine|all|<카테고리>&sort= 가 옮겨 간 주소 */
export function legacyResultsHref(q: Q): string {
  const f = one(q.f);
  if (f === "mine") return "/me?s=closed";
  return closedHref(parseClosed(f ?? "all", q));
}

// ── 코리아픽 /pick?theme= ──────────────────────────────
export const PICK_THEMES = ["travel", "food", "product", "content"] as const;
export type PickTheme = (typeof PICK_THEMES)[number];
export type PickState = { theme: PickTheme | "all" };

export function parsePick(q: Q): PickState {
  return { theme: pick(one(q.theme), ["all", ...PICK_THEMES] as const, "all") };
}
export function pickHref(s: PickState): string {
  return s.theme === "all" ? "/pick" : `/pick?theme=${s.theme}`;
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
    const base = tab === "browse" ? "/c/" : tab === "pick" ? "/pick" : "/me";
    return v && v.startsWith(base) ? v : null;
  } catch {
    return null;
  }
}
