"use client";

import Link from "@/components/ui/Link";
import { track, type EventName } from "@/lib/analytics";

type Params = Record<string, string | number | boolean>;

/** 누르면 GA 이벤트를 남기는 링크 (서버 컴포넌트 안에서 쓰려고) */
export function TrackLink({
  href,
  event,
  params,
  className,
  children,
  ...rest
}: { href: string; event: EventName; params?: Params; className?: string; children: React.ReactNode } & Omit<React.ComponentProps<typeof Link>, "href" | "onClick">) {
  return (
    <Link href={href} className={className} onClick={() => track(event, params)} {...rest}>
      {children}
    </Link>
  );
}
