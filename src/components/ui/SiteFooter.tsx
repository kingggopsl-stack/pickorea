import Link from "@/components/ui/Link";
import { CONTACT_EMAIL, copy } from "@/lib/copy";

/** 푸터 (v2.4): 서비스 소개 · 이용약관 · 개인정보처리방침 · 문의 / © Pickorea. 홈에서는 소개 링크에 from=home_footer */
export function SiteFooter({ aboutFrom }: { aboutFrom?: "home_footer" }) {
  const F = copy.footer;
  const links = [
    [aboutFrom ? `/about?from=${aboutFrom}` : "/about", F.about],
    ["/terms", F.terms],
    ["/privacy", F.privacy],
  ] as const;
  return (
    <footer className="mt-auto flex flex-col items-center gap-1.5 px-4 pt-5 pb-6 text-[11px] leading-4 text-ink-muted">
      <nav className="flex flex-wrap items-center justify-center" aria-label="사이트 정보">
        {links.map(([href, label]) => (
          <span key={href} className="after:mx-1.5 after:content-['·']">
            <Link href={href} className="inline-flex min-h-6 items-center">
              {label}
            </Link>
          </span>
        ))}
        <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex min-h-6 items-center">
          {F.contact}
        </a>
      </nav>
      <span>{F.copyright}</span>
    </footer>
  );
}
