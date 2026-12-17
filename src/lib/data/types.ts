import type { CategoryId } from "@/lib/categories";
import type { PickTheme } from "@/lib/subnav";

export type Question = {
  id: number;
  category: CategoryId;
  title: string;
  description: string | null;
  placeholder: string | null;
  item_noun: string;
  max_items: number;
  opens_at: string;
  closes_at: string;
  // v2
  qtype: "daily" | "taste" | "brand" | "season";
  is_sponsored: boolean;
  cover_url: string | null;
  topic: { name: string } | null;
  series: { name: string; weekday: number | null } | null;
};

export type AnswerItem = { raw_text: string; position: number; item_id?: number };

export type Answer = {
  id: string;
  question_id: number;
  nickname: string;
  note: string | null;
  like_count: number;
  created_at: string;
  /** editor = 운영자가 넣은 에디터 픽 (순위·집계에서 빠짐) */
  source?: "user" | "editor";
  items: AnswerItem[];
};

/** 내 답: 숨김·보류 상태까지 본다 (service_role 로 읽음) */
export type MyAnswer = Answer & { is_hidden: boolean; is_pending: boolean };

export type RankRow = { rank: number; item_id: number; display_name: string; mentions: number };

export type ItemRank = {
  item_id: number;
  raw_text: string;
  display_name: string;
  rank: number | null;
  mentions: number;
  item_position: number;
};

export type Suggestion = { item_id: number; display_name: string; mentions: number; is_prefix?: boolean; similarity?: number };

/** A-05 유사 항목 안내 */
export type SimilarItem = { item_id: number; display_name: string; mentions: number; similarity: number };

/** C-01 나와 겹친 답 */
export type Match = { answer: Answer; overlap: number };

export type Device = { nickname: string; nickname_custom: boolean };

export type VaultStats = { questions: number; items: number; shared: number };

export const isOpen = (q: Pick<Question, "opens_at" | "closes_at">, now = Date.now()) =>
  new Date(q.opens_at).getTime() <= now && now < new Date(q.closes_at).getTime();

/** 코리아픽이 이어 주는 질문 */
export type PickQuestion = Pick<Question, "id" | "category" | "title" | "opens_at" | "closes_at">;
export type PickLink = { label: string; url: string; kind: "info" | "affiliate" };

/** 코리아픽 목록·홈 카드 */
export type PickCard = {
  id: number;
  slug: string;
  title: string;
  /** data = 실제 답 30개 이상, editor = 모자라서 에디터가 쓴 편 */
  pick_type: "data" | "editor";
  theme: PickTheme;
  segment: { age_band?: string; gender?: string } | null;
  sample_n: number | null;
  as_of: string | null;
  is_sponsored: boolean;
  sponsor_name: string | null;
  cover_url: string | null;
  question: PickQuestion;
  items: { rank: number; headline: string }[];
};

export type PickDetail = Omit<PickCard, "items"> & {
  subtitle: string | null;
  intro: string | null;
  surprise_items: string[];
  next: PickQuestion | null;
  items: {
    rank: number;
    headline: string;
    body: string | null;
    image_url: string | null;
    picked_n: number | null;
    links: PickLink[];
    quote: { nickname: string; note: string | null } | null;
  }[];
};
