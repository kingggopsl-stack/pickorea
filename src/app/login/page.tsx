import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthUser, getProfile, loginProviders } from "@/lib/auth/member";
import { externalOpenUrl, inAppBrowser } from "@/lib/auth/inapp";
import { requestOrigin, safeNext } from "@/lib/auth/next";
import { Login } from "@/components/screens/Login";

export const metadata: Metadata = { title: "로그인", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** v3 로그인 (카카오·구글). 답하기에는 필요 없고, 기록을 이어 보고 싶은 사람만 온다 */
export default async function LoginPage({ searchParams }: Props) {
  const [q, h, providers, user] = await Promise.all([searchParams, headers(), loginProviders(), getAuthUser()]);
  const next = safeNext(q.next);
  if (user) redirect((await getProfile(user.id)) ? next : "/welcome");
  const where = inAppBrowser(h.get("user-agent"));
  const url = `${requestOrigin(h)}/login?next=${encodeURIComponent(next)}`;
  return (
    <Login
      providers={providers}
      next={next}
      error={q.error === "cancelled" || q.error === "failed" ? q.error : null}
      done={q.done === "withdrawn" || q.done === "cancelled" ? q.done : null}
      inApp={where && { url, openUrl: externalOpenUrl(where, url) }}
    />
  );
}
