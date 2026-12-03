import type { CategoryId } from "@/lib/categories";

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
};

export type AnswerItem = { raw_text: string; position: number; item_id?: number };

export type Answer = {
  id: string;
  question_id: number;
  nickname: string;
  note: string | null;
  like_count: number;
  created_at: string;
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

export type Suggestion = { item_id: number; display_name: string; mentions: number };

export const isOpen = (q: Pick<Question, "opens_at" | "closes_at">, now = Date.now()) =>
  new Date(q.opens_at).getTime() <= now && now < new Date(q.closes_at).getTime();
