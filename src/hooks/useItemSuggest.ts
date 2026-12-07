"use client";

import { useEffect, useRef, useState } from "react";
import { similarItem, suggestItems } from "@/app/actions/answer";
import { normalizeItem } from "@/lib/normalize";
import { track } from "@/lib/analytics";
import type { SimilarItem, Suggestion } from "@/lib/data/types";

const DEBOUNCE_MS = 150;

/**
 * A-04 자동완성(1글자부터, 최대 5개) + A-05 유사 항목 안내.
 * 입력이 멈추고 150ms 뒤에 찾는다. 유사 항목은 입력칸을 떠날 때 확인한다.
 */
export function useItemSuggest(questionId: number, value: string) {
  const [list, setList] = useState<Suggestion[]>([]);
  const [similar, setSimilar] = useState<SimilarItem | null>(null);
  const reqRef = useRef(0);
  const skipNext = useRef(false);
  const dismissed = useRef(new Set<string>());

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    setSimilar(null);
    const q = value.trim();
    if (normalizeItem(q).length < 1) {
      setList([]);
      return;
    }
    const req = ++reqRef.current;
    const t = setTimeout(async () => {
      const res = await suggestItems(questionId, q);
      if (req !== reqRef.current) return;
      // 입력과 똑같은 항목만 있으면 메뉴를 띄우지 않는다
      const same = res.length === 1 && normalizeItem(res[0].display_name) === normalizeItem(q);
      setList(same ? [] : res);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [value, questionId]);

  /** 자동완성에서 고름 → 입력값을 표준 항목 이름으로 */
  function pick(s: Suggestion, setValue: (v: string) => void) {
    skipNext.current = true;
    setValue(s.display_name);
    setList([]);
    track("autocomplete_pick", { question_id: questionId, mentions: s.mentions });
  }

  /** 입력칸을 떠날 때: 비슷한 표준 항목이 있으면 안내 */
  async function checkSimilar() {
    const q = value.trim();
    if (normalizeItem(q).length < 2 || dismissed.current.has(normalizeItem(q))) return;
    const res = await similarItem(questionId, q);
    if (res && normalizeItem(res.display_name) !== normalizeItem(q) && value.trim() === q) {
      setSimilar(res);
      track("similar_shown", { question_id: questionId, similarity: Math.round(res.similarity * 100) / 100 });
    }
  }

  function acceptSimilar(setValue: (v: string) => void) {
    if (!similar) return;
    skipNext.current = true;
    setValue(similar.display_name);
    track("similar_accept", { question_id: questionId });
    setSimilar(null);
  }

  function keepAsIs() {
    dismissed.current.add(normalizeItem(value.trim()));
    setSimilar(null);
  }

  return { list, clear: () => setList([]), pick, similar, checkSimilar, acceptSimilar, keepAsIs };
}
