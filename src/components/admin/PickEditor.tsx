"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePick, type PickResult } from "@/app/actions/adminPicks";
import { emptyItem, matchesTop, PICK_MIN_ANSWERS, refillItems, THEME_NAMES, type PickDraft, type PickItemDraft, type Quote } from "@/lib/admin/pick";
import type { RankRow } from "@/lib/data/types";
import { PICK_THEMES } from "@/lib/subnav";
import { ImageField } from "./ImageField";
import { PickItemCard } from "./PickItemCard";
import { AREA, CARD, INPUT, LEGEND, Result } from "./ui";

type Props = {
  id: number;
  value: PickDraft;
  published: boolean;
  /** 한 번이라도 발행했으면 주소를 잠근다 */
  slugLocked: boolean;
  count: number;
  top: RankRow[];
  surprises: string[];
  quotes: Quote[];
  nextChoices: { id: number; label: string }[];
};

/** 코리아픽 작성. 입력은 저장을 누를 때 한꺼번에 보낸다 */
export function PickEditor({ id, value, published, slugLocked, count, top, surprises, quotes, nextChoices }: Props) {
  const router = useRouter();
  const [v, setV] = useState(value);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<PickResult>({});
  const [extra, setExtra] = useState("");
  const [pending, start] = useTransition();
  const change = (fn: (old: PickDraft) => PickDraft) => {
    setV(fn);
    setDirty(true);
    setState({});
  };
  const set = (patch: Partial<PickDraft>) => change((old) => ({ ...old, ...patch }));
  const setItem = (n: number, patch: Partial<PickItemDraft>) => change((old) => ({ ...old, items: old.items.map((x, i) => (i === n ? { ...x, ...patch } : x)) }));

  // 저장하지 않고 창을 닫으면 물어본다
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = (preview: boolean) =>
    start(async () => {
      try {
        const r = await savePick(id, v);
        setState(r);
        if (r.error) return;
        setDirty(false);
        if (preview) router.push(`/admin/picks/${id}/preview`);
      } catch {
        setState({ error: "저장하지 못했어요. 적은 글은 그대로 있으니 잠시 후 다시 눌러 주세요" });
      }
    });

  const refill = (pick_type: PickDraft["pick_type"] = v.pick_type) => {
    const r = refillItems(v.items, top);
    if (r.dropped.length && !confirm(`지금 1~3위에 없는 항목의 글이 지워져요: ${r.dropped.join(", ")}\n\n계속할까요?`)) return;
    set({ pick_type, items: r.items });
  };
  const data = v.pick_type === "data";
  const toggleSurprise = (name: string) => set({ surprise_items: v.surprise_items.includes(name) ? v.surprise_items.filter((s) => s !== name) : [...v.surprise_items, name] });
  const addSurprise = () => {
    const name = extra.trim();
    if (name && !v.surprise_items.includes(name)) set({ surprise_items: [...v.surprise_items, name] });
    setExtra("");
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "preview");
      }}
    >
      {/* 저장하는 동안 고친 글이 사라지지 않게 잠근다 */}
      <fieldset disabled={pending} className="contents">
        <section className={`${CARD} flex flex-col gap-5 p-5`}>
          <h2 className="text-title">제목과 소개</h2>
          <fieldset disabled={published}>
            <legend className={LEGEND}>기준</legend>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="pk-choice !px-4 disabled:opacity-50" aria-pressed={data} disabled={count < PICK_MIN_ANSWERS} onClick={() => !data && refill("data")}>
                참여자가 고른 픽
              </button>
              <button type="button" className="pk-choice !px-4 disabled:opacity-50" aria-pressed={!data} onClick={() => set({ pick_type: "editor" })}>
                에디터가 고른 픽
              </button>
            </div>
            <p className="mt-2 text-caption text-ink-muted">
              {count < PICK_MIN_ANSWERS
                ? `실제 답이 ${count}개라 에디터 편으로만 낼 수 있어요. ${PICK_MIN_ANSWERS}개부터 참여자 편이 돼요`
                : data
                  ? `제목 앞에 '참여자 ${count}명이 고른'이 붙어요. 숫자는 발행할 때 다시 세요`
                  : "제목 앞에 '에디터가 고른 픽'이 붙고, 순위 숫자와 참여자 수는 나오지 않아요"}
            </p>
          </fieldset>
          <fieldset>
            <legend className={LEGEND}>유형</legend>
            <div className="flex flex-wrap gap-2">
              {PICK_THEMES.map((t) => (
                <button key={t} type="button" className="pk-choice !px-4" aria-pressed={v.theme === t} onClick={() => set({ theme: t })}>
                  {THEME_NAMES[t]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="pk-field">
            <label htmlFor="p-title">제목</label>
            <input id="p-title" className={INPUT} value={v.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="pk-field">
            <label htmlFor="p-sub">한 줄 설명 (선택)</label>
            <input id="p-sub" className={INPUT} value={v.subtitle} maxLength={80} onChange={(e) => set({ subtitle: e.target.value })} />
          </div>
          <div className="pk-field">
            <label htmlFor="p-intro">소개글 (2~3문장)</label>
            <textarea id="p-intro" className={AREA} rows={4} value={v.intro} maxLength={600} onChange={(e) => set({ intro: e.target.value })} />
          </div>
          <div className="pk-field">
            <label htmlFor="p-slug">{slugLocked ? "주소 (한 번 발행해서 바꿀 수 없어요)" : "주소 (영문 소문자·숫자·-)"}</label>
            <div className="flex items-center gap-2">
              <span className="text-body text-ink-muted">/pick/</span>
              <input id="p-slug" className={INPUT} value={v.slug} maxLength={80} disabled={slugLocked} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ slug: e.target.value })} />
            </div>
          </div>
          <div>
            <ImageField label="커버 사진" value={v.cover_url} onChange={(cover_url) => set({ cover_url })} />
            <p className="mt-2 text-caption text-ink-muted">직접 찍은 사진이나 무료 사진만 올려 주세요. 앨범 커버와 제품 공식 사진은 쓰지 않아요</p>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-title">{data ? "1~3위" : "고른 항목"}</h2>
              <p className="pk-num text-caption text-ink-muted">
                {top.length
                  ? `지금 순위: ${top
                      .slice(0, 3)
                      .map((r) => `${r.rank}위 ${r.display_name}(${r.mentions}명)`)
                      .join(" · ")}`
                  : "아직 두 번 이상 나온 항목이 없어요"}
              </p>
            </div>
            {!published && top.length > 0 && (
              <button type="button" className="pk-btn pk-btn-outline !h-11 !px-4" onClick={() => refill()}>
                순위 다시 가져오기
              </button>
            )}
          </div>
          {data && !published && !matchesTop(v.items, top) && (
            <p className="rounded-md bg-pick-soft px-4 py-3 text-body">적어 둔 순위가 지금 1~3위와 달라요. ‘순위 다시 가져오기’를 누르면 같은 항목의 글은 그대로 따라가요</p>
          )}
          {v.items.map((it, n) => (
            <PickItemCard
              key={it.item_id ?? `e${n}`}
              n={n}
              item={it}
              heading={data ? `${n + 1}위` : `항목 ${n + 1}`}
              meta={it.item_id === null ? undefined : top.find((r) => r.item_id === it.item_id)}
              // 순위에 없는 항목을 직접 적은 에디터 편은 모든 한마디에서 고른다
              quotes={it.item_id === null ? quotes : quotes.filter((q) => q.itemIds.includes(it.item_id!))}
              onChange={(patch) => setItem(n, patch)}
              onRemove={data || published ? undefined : () => set({ items: v.items.filter((_, i) => i !== n) })}
            />
          ))}
          {!data && !published && v.items.length < 5 && (
            <button type="button" className="pk-btn pk-btn-outline pk-btn-block" onClick={() => set({ items: [...v.items, emptyItem()] })}>
              항목 추가
            </button>
          )}
        </section>

        <section className={`${CARD} flex flex-col gap-4 p-5`}>
          <div>
            <h2 className="text-title">의외의 선택 (6개까지)</h2>
            <p className="text-caption text-ink-muted">한두 명만 적은 답이에요. 눈에 띄는 것을 골라 주세요</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[...new Set([...v.surprise_items, ...surprises])].map((s) => (
              <button key={s} type="button" className="pk-choice !px-4" aria-pressed={v.surprise_items.includes(s)} onClick={() => toggleSurprise(s)}>
                {s}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              aria-label="의외의 선택 직접 추가"
              className={INPUT}
              value={extra}
              maxLength={40}
              placeholder="목록에 없으면 직접 적기"
              onChange={(e) => setExtra(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                addSurprise();
              }}
            />
            <button type="button" className="pk-btn pk-btn-outline !h-11 flex-none !px-4" onClick={addSurprise}>
              추가
            </button>
          </div>
        </section>

        <section className={`${CARD} flex flex-col gap-4 p-5`}>
          <h2 className="text-title">이어지는 질문과 협찬</h2>
          <div className="pk-field">
            <label htmlFor="p-next">이어지는 질문 ([나도 적어보기]가 이 질문으로 가요)</label>
            <select id="p-next" className={INPUT} value={v.next_question_id ?? ""} onChange={(e) => set({ next_question_id: Number(e.target.value) || null })}>
              <option value="">없음</option>
              {nextChoices.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-body">
            <input type="checkbox" className="pk-check" checked={v.is_sponsored} onChange={(e) => set({ is_sponsored: e.target.checked })} />
            협찬 편 (‘협찬’ 칩이 붙어요)
          </label>
          {v.is_sponsored && (
            <div className="pk-field">
              <label htmlFor="p-sponsor">협찬사 이름</label>
              <input id="p-sponsor" className={INPUT} value={v.sponsor_name} maxLength={30} onChange={(e) => set({ sponsor_name: e.target.value })} />
            </div>
          )}
        </section>

        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-paper px-4 py-3">
          {pending ? <span className="text-caption text-ink-muted">저장하는 중…</span> : <Result state={state} />}
          {dirty && !pending && !state.error && <span className="text-caption text-ink-muted">저장하지 않은 글이 있어요</span>}
          {published ? (
            <button type="submit" className="pk-btn pk-btn-primary">
              저장하고 사이트에 반영
            </button>
          ) : (
            <>
              <button type="submit" className="pk-btn pk-btn-outline">
                초안 저장
              </button>
              <button type="submit" value="preview" className="pk-btn pk-btn-primary">
                저장하고 미리보기
              </button>
            </>
          )}
        </div>
      </fieldset>
    </form>
  );
}
