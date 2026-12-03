"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reportAnswer } from "@/app/actions/reaction";
import { deleteAnswer } from "@/app/actions/answer";
import { track } from "@/lib/analytics";
import { Toast } from "@/components/share/ShareButton";

const REASONS = ["욕설·비하", "개인정보 노출", "광고·스팸", "질문과 상관없음", "기타"];

/** 답 카드의 ··· 메뉴: 공유, 신고 / 내 답이면 수정, 삭제 */
export function MoreMenu({ answerId, questionId, mine, canEdit }: { answerId: string; questionId: number; mine: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  }

  async function copyLink() {
    setOpen(false);
    await navigator.clipboard?.writeText(new URL(`/a/${answerId}`, location.origin).toString());
    track("link_copy", { answer_id: answerId, from: "menu" });
    flash("링크를 복사했어요");
  }

  function report(reason: string) {
    start(async () => {
      const res = await reportAnswer(answerId, reason);
      setReporting(false);
      setOpen(false);
      flash(res.ok ? "신고했어요. 운영자가 확인할게요" : res.error);
      if (res.ok && res.hidden) router.refresh();
    });
  }

  function remove() {
    if (!confirm("내 답을 삭제할까요? 되돌릴 수 없어요.")) return;
    start(async () => {
      const res = await deleteAnswer(answerId);
      setOpen(false);
      if (res.ok) router.refresh();
      else flash("삭제하지 못했어요");
    });
  }

  const item = "block w-full rounded-sm px-3 py-3 text-left text-body hover:bg-card-sunken disabled:text-ink-faint";

  return (
    <div className="relative ml-auto" ref={ref}>
      <button
        type="button"
        className="pk-more min-h-11 min-w-11 cursor-pointer"
        aria-label={mine ? "더보기: 수정, 삭제, 공유" : "더보기: 신고, 공유"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        ···
      </button>
      {open && (
        <div className="absolute right-0 bottom-full z-30 w-44 rounded-md border border-line bg-card p-1 text-ink shadow-menu" role="menu">
          {reporting ? (
            <>
              <p className="px-3 pt-2 pb-1 text-caption text-ink-muted">신고 이유</p>
              {REASONS.map((r) => (
                <button key={r} type="button" role="menuitem" className={item} disabled={pending} onClick={() => report(r)}>
                  {r}
                </button>
              ))}
            </>
          ) : (
            <>
              {mine && canEdit && (
                <button type="button" role="menuitem" className={item} onClick={() => router.push(`/q/${questionId}?write=1`, { scroll: false })}>
                  수정
                </button>
              )}
              {mine && (
                <button type="button" role="menuitem" className={item} disabled={pending} onClick={remove}>
                  삭제
                </button>
              )}
              <button type="button" role="menuitem" className={item} onClick={copyLink}>
                링크 복사
              </button>
              {!mine && (
                <button type="button" role="menuitem" className={`${item} !text-pick-text`} onClick={() => setReporting(true)}>
                  신고
                </button>
              )}
            </>
          )}
        </div>
      )}
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}
