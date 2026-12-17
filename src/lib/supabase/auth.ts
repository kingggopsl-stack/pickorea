import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_COOKIE } from "./authCookie";
import { DB_SCHEMA } from "./schema";

/**
 * 로그인 세션 클라이언트 (anon 키 + 쿠키). 요청마다 새로 만든다.
 * 회원 기능은 로그인 확인에만 쓰고 DB 는 db()·adminDb() 로 읽는다. 관리자 화면은 이것으로 DB 를 읽고 써서 RLS is_admin() 이 한 번 더 막는다.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function authClient(): Promise<SupabaseClient<any, any>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 없어요 (.env.local)");
  const store = await cookies();
  return createServerClient(url, key, {
    db: { schema: DB_SCHEMA },
    cookieOptions: AUTH_COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // 서버 컴포넌트에서는 쿠키를 못 쓴다. 세션 갱신은 proxy.ts 가 한다
        }
      },
    },
  });
}
