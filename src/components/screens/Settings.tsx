"use client";

import Link from "@/components/ui/Link";
import { useState } from "react";
import { CONTACT_EMAIL, copy } from "@/lib/copy";
import { Icon } from "@/components/ui/Icon";
import { Picky } from "@/components/about/Characters";
import { HelpSheet } from "./HelpSheet";
import { LeaveRows, MemberInfoForm, type MemberInfo } from "./MemberSettings";
import { Nickname } from "./Nickname";

const ROW = "flex min-h-[60px] w-full items-center gap-3 border-b border-line bg-card px-4 text-left text-body-lg";

function Chevron() {
  return <Icon name="back" size={20} className="flex-none rotate-180 text-ink-muted" />;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="px-4 pt-6 pb-2 text-caption !font-semibold text-ink-muted">{title}</h2>
      <div className="border-t border-line">{children}</div>
    </section>
  );
}

/** v2.4 내 페이지 › 설정: 계정(닉네임) / Pickorea(서비스 소개·이용 방법·문의하기) / 약관. v3: 로그인(로그인 전) / 내 정보·로그아웃·탈퇴(회원) */
export function Settings({ nickname, member, canLogin, isAdmin }: { nickname: string | null; member: MemberInfo | null; canLogin: boolean; isAdmin: boolean }) {
  const [help, setHelp] = useState(false);
  return (
    <div className="mx-auto flex max-w-[480px] flex-col">
      <header className="grid h-14 grid-cols-[44px_1fr_44px] items-center px-2">
        <Link className="pk-icon-btn" href="/me" aria-label="뒤로">
          <Icon name="back" />
        </Link>
        <h1 className="text-title !font-extrabold">{copy.settings.title}</h1>
      </header>

      {(nickname || canLogin || isAdmin) && (
        <Group title={copy.settings.groups.account}>
          {nickname && (
            <div className="border-b border-line bg-card px-4 py-3">
              <Nickname initial={nickname} mode="setting" />
            </div>
          )}
          {canLogin && (
            <Link href="/login?next=/me/settings" className={ROW}>
              <span className="flex flex-1 flex-col">
                {copy.settings.login}
                <span className="text-caption text-ink-muted">{copy.settings.loginSub}</span>
              </span>
              <Chevron />
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin" className={ROW}>
              <span className="flex-1">{copy.settings.admin}</span>
              <Chevron />
            </Link>
          )}
        </Group>
      )}

      {member && (
        <Group title={copy.settings.groups.info}>
          <MemberInfoForm info={member} />
        </Group>
      )}

      <Group title={copy.settings.groups.pickorea}>
        <Link href="/about?from=settings" className={ROW}>
          <Picky size={24} label={null} />
          <span className="flex-1">{copy.settings.about}</span>
          <Chevron />
        </Link>
        <button type="button" className={ROW} onClick={() => setHelp(true)}>
          <span className="flex-1">{copy.settings.howTo}</span>
          <Chevron />
        </button>
        <a href={`mailto:${CONTACT_EMAIL}`} className={ROW}>
          <span className="flex-1">{copy.settings.contact}</span>
          <Chevron />
        </a>
      </Group>

      <Group title={copy.settings.groups.terms}>
        {(
          [
            ["/terms", copy.settings.terms],
            ["/privacy", copy.settings.privacy],
            ["/rules", copy.settings.rules],
          ] as const
        ).map(([href, label]) => (
          <Link key={href} href={href} className={ROW}>
            <span className="flex-1">{label}</span>
            <Chevron />
          </Link>
        ))}
      </Group>

      {member && <LeaveRows />}

      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}
