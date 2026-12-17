"use client";

import type { PickItemDraft, Quote } from "@/lib/admin/pick";
import type { PickLink, RankRow } from "@/lib/data/types";
import { ImageField } from "./ImageField";
import { AREA, CARD, INPUT, LEGEND } from "./ui";

const SMALL = "pk-btn pk-btn-ghost !h-11 !px-4";

type Props = {
  n: number;
  item: PickItemDraft;
  heading: string;
  meta?: RankRow;
  quotes: Quote[];
  onChange: (patch: Partial<PickItemDraft>) => void;
  onRemove?: () => void;
};

/** 코리아픽 항목 하나: 이름·본문·인용·사진·링크 */
export function PickItemCard({ n, item, heading, meta, quotes, onChange, onRemove }: Props) {
  const fid = `p-item-${n}`;
  // 고른 뒤에 지워지거나 숨겨진 답
  const lost = item.quote_answer_id !== null && !quotes.some((q) => q.id === item.quote_answer_id);
  const setLink = (i: number, patch: Partial<PickLink>) => onChange({ links: item.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  return (
    <section className={`${CARD} flex flex-col gap-4 p-5`} aria-label={heading}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex flex-wrap items-baseline gap-x-2 text-title-lg !font-extrabold">
          {heading}
          {meta && <span className="pk-num text-caption text-ink-muted">{`${meta.display_name} · ${meta.mentions}명이 적었어요`}</span>}
        </h3>
        {onRemove && (
          <button type="button" className={`${SMALL} flex-none`} onClick={onRemove}>
            항목 빼기
          </button>
        )}
      </div>
      <div className="pk-field">
        <label htmlFor={`${fid}-h`}>보이는 이름</label>
        <input id={`${fid}-h`} className={INPUT} value={item.headline} maxLength={80} placeholder="예: 강릉" onChange={(e) => onChange({ headline: e.target.value })} />
      </div>
      <div className="pk-field">
        <label htmlFor={`${fid}-b`}>본문 (무엇인지 2문장 + 팁 1문장)</label>
        <textarea id={`${fid}-b`} className={AREA} rows={4} value={item.body} maxLength={800} onChange={(e) => onChange({ body: e.target.value })} />
      </div>
      <div className="pk-field">
        <label htmlFor={`${fid}-q`}>인용할 한마디 (실제 답에서 골라요)</label>
        <select id={`${fid}-q`} className={INPUT} value={item.quote_answer_id ?? ""} disabled={!quotes.length && !lost} onChange={(e) => onChange({ quote_answer_id: e.target.value || null })}>
          <option value="">{quotes.length || lost ? "인용 안 함" : "한마디를 남긴 답이 없어요"}</option>
          {lost && <option value={item.quote_answer_id!}>지금은 볼 수 없는 답이에요 (사이트에 나오지 않아요)</option>}
          {quotes.map((q) => (
            <option key={q.id} value={q.id}>{`“${q.note}” — ${q.nickname}`}</option>
          ))}
        </select>
      </div>
      <ImageField label="항목 사진" value={item.image_url} onChange={(image_url) => onChange({ image_url })} />
      <fieldset className="flex flex-col gap-2">
        <legend className={LEGEND}>링크 (4개까지)</legend>
        {item.links.map((l, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[180px_1fr_110px_auto]">
            <input aria-label={`링크 ${i + 1} 이름`} className={INPUT} value={l.label} maxLength={20} placeholder="예: 여행 정보 보기" onChange={(e) => setLink(i, { label: e.target.value })} />
            <input aria-label={`링크 ${i + 1} 주소`} className={INPUT} value={l.url} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="https://" onChange={(e) => setLink(i, { url: e.target.value })} />
            <select aria-label={`링크 ${i + 1} 종류`} className={INPUT} value={l.kind} onChange={(e) => setLink(i, { kind: e.target.value as PickLink["kind"] })}>
              <option value="info">정보</option>
              <option value="affiliate">제휴</option>
            </select>
            <button type="button" className={SMALL} aria-label={`링크 ${i + 1} 빼기`} onClick={() => onChange({ links: item.links.filter((_, j) => j !== i) })}>
              빼기
            </button>
          </div>
        ))}
        {item.links.length < 4 && (
          <button type="button" className={`${SMALL} self-start`} onClick={() => onChange({ links: [...item.links, { label: "", url: "", kind: "info" }] })}>
            링크 추가
          </button>
        )}
      </fieldset>
    </section>
  );
}
