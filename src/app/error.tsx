"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-start justify-center gap-3 px-4">
      <h1 className="text-title-lg">잠시 문제가 생겼어요</h1>
      <p className="text-body text-ink-muted">잠시 후 다시 시도해 주세요.</p>
      <button type="button" className="pk-btn pk-btn-primary" onClick={reset}>
        다시 시도
      </button>
    </div>
  );
}
