import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { isAdminUser } from "./admin";
import { getMember } from "./member";

/** 관리자 = 지금 ADMIN_EMAILS 에 있는 구글 계정 + DB 의 profiles.is_admin. 둘 중 하나라도 아니면 null */
export const getAdmin = cache(async () => {
  const member = await getMember();
  return member?.profile.is_admin && isAdminUser(member.user) ? member : null;
});

/** /admin 의 모든 화면과 Server Action 이 맨 먼저 부른다. 관리자가 아니면 없는 페이지처럼 보인다 */
export async function requireAdmin() {
  return (await getAdmin()) ?? notFound();
}
