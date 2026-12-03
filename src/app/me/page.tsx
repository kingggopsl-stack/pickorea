import type { Metadata } from "next";
import Link from "next/link";
import { listMyAnswers } from "@/lib/data/queries";
import { isOpen } from "@/lib/data/types";
import { readDeviceId } from "@/lib/device";
import { catClass } from "@/lib/categories";
import { timeAgo } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { CategoryChip, Chip } from "@/components/ui/Chip";
import { DeleteAnswerButton } from "@/components/answer/DeleteAnswerButton";

export const metadata: Metadata = { title: "내 기록", robots: { index: false } };

/** S6 내 기록: 이 기기에서 쓴 답 목록, 수정·삭제 */
export default async function MyPage() {
  const answers = await listMyAnswers(await readDeviceId());

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] pb-10">
      <header className="flex h-14 items-center gap-1 px-1">
        <Link className="pk-icon-btn" href="/" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <h1 className="text-title">내 기록</h1>
      </header>
      <p className="px-4 pb-3 text-caption text-ink-muted">이 기기에서 쓴 답이에요. 브라우저 기록을 지우면 수정할 수 없어요.</p>

      {answers.length === 0 ? (
        <div className="mx-4 flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-5">
          <p className="text-body text-ink-muted">아직 적은 답이 없어요.</p>
          <Link className="pk-btn pk-btn-primary pk-btn-sm" href="/">
            질문 보러 가기
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3 px-4">
          {answers.map((a) => {
            const open = isOpen(a.question);
            const status = a.is_hidden ? "숨겨짐" : a.is_pending ? "확인 중" : !open ? "마감" : null;
            return (
              <li key={a.id} className={`pk-acard ${catClass(a.question.category)}`}>
                <div className="flex items-center gap-2">
                  <CategoryChip category={a.question.category} />
                  {status && <Chip variant="quiet">{status}</Chip>}
                  <span className="ml-auto text-caption text-ink-muted">{timeAgo(a.created_at)}</span>
                </div>
                <Link href={`/a/${a.id}`} className="text-title">
                  {a.question.title}
                </Link>
                <ul className="pk-acard-items">
                  {a.items.map((it) => (
                    <li key={it.position}>{it.raw_text}</li>
                  ))}
                </ul>
                {a.note && <p className="pk-acard-note">{a.note}</p>}
                <div className="flex gap-2">
                  {open && (
                    <Link className="pk-btn pk-btn-outline pk-btn-sm" href={`/q/${a.question_id}?write=1`}>
                      수정
                    </Link>
                  )}
                  <DeleteAnswerButton answerId={a.id} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
