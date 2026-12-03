import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto flex flex-col gap-2 border-t border-line px-4 pt-6 pb-8 text-caption text-ink-muted">
      <nav className="flex flex-wrap gap-4" aria-label="정책">
        <Link href="/terms">이용약관</Link>
        <Link href="/privacy">개인정보처리방침</Link>
        <Link href="/rules">운영 원칙</Link>
      </nav>
      <span>pickorea.kr</span>
    </footer>
  );
}
