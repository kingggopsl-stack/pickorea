"use client";

import Link from "@/components/ui/Link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { startLogin } from "@/app/actions/auth";
import { track } from "@/lib/analytics";
import { copy } from "@/lib/copy";
import { Icon } from "@/components/ui/Icon";
import { Wordmark } from "@/components/ui/Wordmark";
import { Picky } from "@/components/about/Characters";

const C = copy.login;
type Provider = "kakao" | "google";

/** 각 회사의 로그인 버튼 안내에 정해진 색과 심벌 (우리 토큰을 쓰지 않는 유일한 곳) */
const LOGO: Record<Provider, React.ReactNode> = {
  kakao: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#000" d="M12 3.5C6.5 3.5 2 7 2 11.3c0 2.8 1.9 5.2 4.7 6.6l-1 3.5c-.1.3.3.6.6.4l4.1-2.7c.5.1 1 .1 1.6.1 5.5 0 10-3.5 10-7.9S17.5 3.5 12 3.5z" />
    </svg>
  ),
  google: (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.7 7.2l7.7 6C44.4 38 47 31.9 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  ),
};

function ProviderButton({ provider }: { provider: Provider }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="provider" value={provider} disabled={pending} className={`pk-login-btn pk-login-${provider}`} onClick={() => track("login_start", { provider })}>
      {LOGO[provider]}
      {C.with[provider]}
    </button>
  );
}

export function Login({
  providers,
  next,
  error,
  done,
  inApp,
}: {
  providers: Provider[];
  next: string;
  error: "cancelled" | "failed" | null;
  done: "withdrawn" | "cancelled" | null;
  /** 앱 안의 브라우저면 외부 브라우저로 여는 안내를 붙인다 */
  inApp: { url: string; openUrl: string | null } | null;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-4 pb-10">
      <header className="-mx-2 flex h-14 items-center">
        <Link className="pk-icon-btn" href={next} aria-label={C.back}>
          <Icon name="back" />
        </Link>
      </header>
      <div className="flex flex-1 flex-col justify-center gap-8 py-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Picky size={64} label={null} />
          <Wordmark />
          <h1 className="text-title-lg whitespace-pre-line">{done ? C.doneTitle[done] : C.title}</h1>
          <p className="text-body text-ink-muted">{done ? C.doneSub[done] : C.sub}</p>
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-pick-soft px-4 py-3 text-center text-body text-pick-text">
            {C.errors[error]}
          </p>
        )}

        {providers.length === 0 ? (
          <p className="rounded-lg border border-line bg-card p-5 text-center text-body text-ink-muted">{C.soon}</p>
        ) : (
          <form action={startLogin} className="flex flex-col gap-3">
            <input type="hidden" name="next" value={next} />
            {providers.map((p) => (
              <ProviderButton key={p} provider={p} />
            ))}
          </form>
        )}

        {inApp && providers.includes("google") && <InAppNotice {...inApp} kakao={providers.includes("kakao")} />}

        <p className="text-center text-caption text-ink-muted">{C.noNeed}</p>
      </div>
    </div>
  );
}

function InAppNotice({ url, openUrl, kakao }: { url: string; openUrl: string | null; kakao: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt(copy.share.copyPrompt, url);
    }
  }
  return (
    <section className="flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-5" aria-label={C.inApp.title}>
      <b className="text-label">{C.inApp.title}</b>
      <p className="text-body text-ink-muted">{kakao ? C.inApp.bodyKakao : C.inApp.body}</p>
      {openUrl ? (
        <a className="pk-btn pk-btn-outline pk-btn-sm" href={openUrl}>
          {C.inApp.open}
        </a>
      ) : (
        <button type="button" className="pk-btn pk-btn-outline pk-btn-sm" onClick={copyUrl}>
          {copied ? C.inApp.copied : C.inApp.copy}
        </button>
      )}
    </section>
  );
}
