import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { AUTH_COOKIE } from "./authCookie";

/** 로그인 세션 전용 클라이언트 (anon 키 + 쿠키). 요청마다 새로 만든다. DB 는 db()·adminDb() 로 읽고 쓴다 */
export async function authClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 없어요 (.env.local)");
  const store = await cookies();
  return createServerClient(url, key, {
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
