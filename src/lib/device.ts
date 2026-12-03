import "server-only";
import { cookies, headers } from "next/headers";
import { createHash, randomUUID } from "node:crypto";

export const DEVICE_COOKIE = "pk_did";
export const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 2;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 읽기: 서버 컴포넌트에서. 없으면 null (proxy.ts 가 첫 방문에 발급한다) */
export async function readDeviceId(): Promise<string | null> {
  const v = (await cookies()).get(DEVICE_COOKIE)?.value;
  return v && UUID_RE.test(v) ? v : null;
}

/** 쓰기: Server Action 에서. 없으면 새로 발급 */
export async function ensureDeviceId(): Promise<string> {
  const existing = await readDeviceId();
  if (existing) return existing;
  const id = randomUUID();
  (await cookies()).set(DEVICE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: DEVICE_COOKIE_MAX_AGE,
    path: "/",
  });
  return id;
}

/** IP 원문은 저장하지 않고 해시만 (spec §6) */
export async function ipHash(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT ?? "";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}
