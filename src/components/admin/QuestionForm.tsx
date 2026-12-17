"use client";

import { useActionState, useState } from "react";
import { saveQuestion } from "@/app/actions/admin";
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from "@/lib/categories";
import { QTYPES, type QType } from "@/lib/admin/question";
import { submitWith } from "@/components/screens/submitWith";
import { CARD, INPUT, Result } from "./ui";

type Choice = { id: number; name: string };
export type QuestionValues = {
  id: number | null;
  title: string;
  description: string;
  category: CategoryId | null;
  qtype: QType;
  topicIds: number[];
  seriesId: number | null;
  maxItems: number;
  itemNoun: string;
  placeholder: string;
  opensAt: string;
  closesAt: string;
  sponsored: boolean;
  candidate: boolean;
};

const LEGEND = "mb-2 text-caption !font-semibold text-ink-muted";

/** 질문 만들기·수정 */
export function QuestionForm({ value: v, topics, series, saved }: { value: QuestionValues; topics: Choice[]; series: Choice[]; saved?: boolean }) {
  const [state, action, pending] = useActionState(saveQuestion, saved ? { ok: "저장했어요" } : {});
  const [cat, setCat] = useState(v.category);
  const [picked, setPicked] = useState(v.topicIds);
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 3 ? [...p, id] : p));
  const cls = (name: string) => (state.field === name ? `${INPUT} is-error` : INPUT);
  const counts = [...new Set([3, 5, v.maxItems])].sort((a, b) => a - b);

  return (
    <form
      className={`${CARD} flex flex-col gap-5 p-5`}
      onSubmit={(e) => {
        e.preventDefault();
        const publish = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
        submitWith((data) => {
          data.set("publish", publish ? "1" : "");
          action(data);
        }, e.currentTarget);
      }}
    >
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="pk-field">
        <label htmlFor="q-title">질문 (40자까지)</label>
        <input id="q-title" name="title" className={cls("title")} defaultValue={v.title} maxLength={40} required placeholder="예: 겨울에 가장 가고 싶은 국내 여행지는?" />
      </div>
      <div className="pk-field">
        <label htmlFor="q-desc">설명 (선택)</label>
        <input id="q-desc" name="description" className={cls("description")} defaultValue={v.description} maxLength={120} />
      </div>

      <fieldset>
        <legend className={LEGEND}>카테고리</legend>
        <input type="hidden" name="category" value={cat ?? ""} />
        <div className="flex flex-wrap gap-2">
          {CATEGORY_IDS.map((id) => (
            <button key={id} type="button" className="pk-choice !px-4" aria-pressed={cat === id} onClick={() => setCat(id)}>
              {CATEGORIES[id].name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>주제 1~3개 (먼저 고른 것이 대표 주제)</legend>
        {picked.map((id) => (
          <input key={id} type="hidden" name="topics" value={id} />
        ))}
        <div className="flex flex-wrap gap-2">
          {topics.map((t) => (
            <button key={t.id} type="button" className="pk-choice !px-4" aria-pressed={picked.includes(t.id)} onClick={() => toggle(t.id)}>
              {t.name}
              {picked[0] === t.id ? " (대표)" : ""}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="pk-field">
          <label htmlFor="q-open">시작 (한국 시간)</label>
          <input id="q-open" type="datetime-local" name="opens_at" className={cls("opens_at")} defaultValue={v.opensAt} required />
        </div>
        <div className="pk-field">
          <label htmlFor="q-close">마감 (한국 시간)</label>
          <input id="q-close" type="datetime-local" name="closes_at" className={cls("closes_at")} defaultValue={v.closesAt} required />
        </div>
        <div className="pk-field">
          <label htmlFor="q-type">유형</label>
          <select id="q-type" name="qtype" className={INPUT} defaultValue={v.qtype}>
            {Object.entries(QTYPES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="pk-field">
          <label htmlFor="q-series">시리즈 (선택)</label>
          <select id="q-series" name="series" className={INPUT} defaultValue={v.seriesId ?? ""}>
            <option value="">없음</option>
            {series.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="pk-field">
          <label htmlFor="q-max">몇 개까지 적나요</label>
          <select id="q-max" name="max_items" className={INPUT} defaultValue={v.maxItems}>
            {counts.map((n) => (
              <option key={n} value={n}>
                {n}개
              </option>
            ))}
          </select>
        </div>
        <div className="pk-field">
          <label htmlFor="q-noun">항목 이름 (예: 곡, 음식)</label>
          <input id="q-noun" name="item_noun" className={cls("item_noun")} defaultValue={v.itemNoun} maxLength={10} />
        </div>
      </div>
      <div className="pk-field">
        <label htmlFor="q-hint">입력칸 힌트 (선택)</label>
        <input id="q-hint" name="placeholder" className={cls("placeholder")} defaultValue={v.placeholder} maxLength={40} placeholder="예: 강릉" />
      </div>
      <div className="flex flex-wrap gap-x-6">
        <label className="flex min-h-11 items-center gap-3 text-body">
          <input type="checkbox" name="korea_pick_candidate" className="pk-check" defaultChecked={v.candidate} />
          코리아픽 후보
        </label>
        <label className="flex min-h-11 items-center gap-3 text-body">
          <input type="checkbox" name="is_sponsored" className="pk-check" defaultChecked={v.sponsored} />
          협찬 질문
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {!pending && <Result state={state} />}
        {v.id ? (
          <button type="submit" className="pk-btn pk-btn-primary" disabled={pending}>
            질문 저장
          </button>
        ) : (
          <>
            <button type="submit" value="draft" className="pk-btn pk-btn-outline" disabled={pending}>
              초안으로 저장
            </button>
            <button type="submit" value="publish" className="pk-btn pk-btn-primary" disabled={pending}>
              시각에 맞춰 공개
            </button>
          </>
        )}
      </div>
    </form>
  );
}
