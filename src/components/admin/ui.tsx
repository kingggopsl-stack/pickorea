import Link from "next/link";

export const CARD = "rounded-lg border border-line bg-card";
/** 관리자 화면의 작은 입력칸 (pk-input 은 사용자 화면용 52px) */
export const INPUT = "pk-input !h-11 !text-body";
export const AREA = "pk-input !h-auto !py-3 !text-body";
export const LEGEND = "mb-2 text-caption !font-semibold text-ink-muted";

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-title-lg !font-extrabold">{title}</h1>
        {sub && <p className="mt-1 text-body text-ink-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Tabs({ items }: { items: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="목록 나누기">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={`inline-flex h-11 items-center rounded-pill border px-4 text-label ${t.on ? "border-ink bg-ink text-on-ink" : "border-line bg-card"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Result({ state }: { state: { ok?: string; error?: string } }) {
  return (
    <span role="status" className={`text-caption ${state.error ? "text-pick-text" : "text-ink-muted"}`}>
      {state.error ?? state.ok ?? ""}
    </span>
  );
}
