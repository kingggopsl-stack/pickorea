import "server-only";
import { cookies } from "next/headers";
import { VARIANT_COOKIE, forcedVariant, parseVariant, type Variant } from "./variant";

/** 서버 컴포넌트에서 이번 요청의 화면. proxy.ts 가 첫 방문에 쿠키를 정해 둔다 */
export async function readVariant(): Promise<Variant> {
  return forcedVariant() ?? parseVariant((await cookies()).get(VARIANT_COOKIE)?.value) ?? "A";
}
