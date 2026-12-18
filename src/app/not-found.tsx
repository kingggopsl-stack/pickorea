import Link from "@/components/ui/Link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-start justify-center gap-3 px-4">
      <h1 className="text-title-lg">찾는 페이지가 없어요</h1>
      <p className="text-body text-ink-muted">삭제됐거나 주소가 바뀌었을 수 있어요.</p>
      <Link className="pk-btn pk-btn-primary" href="/">
        홈으로
      </Link>
    </div>
  );
}
