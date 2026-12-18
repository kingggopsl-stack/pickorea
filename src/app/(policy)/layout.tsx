import Link from "@/components/ui/Link";
import { Icon } from "@/components/ui/Icon";
import { SiteFooter } from "@/components/ui/SiteFooter";

/** S7 정책 페이지 공통 틀 */
export default function PolicyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <header className="flex h-14 items-center px-1">
        <Link className="pk-icon-btn" href="/" aria-label="홈으로">
          <Icon name="back" />
        </Link>
      </header>
      <article className="flex flex-col gap-4 px-4 pb-10 text-body [&_h1]:text-title-lg [&_h2]:mt-4 [&_h2]:text-title [&_h3]:mt-1 [&_h3]:text-label [&_a]:break-all [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_p]:text-ink [&_.meta]:text-caption [&_.meta]:text-ink-muted">
        {children}
      </article>
      <SiteFooter />
    </div>
  );
}
