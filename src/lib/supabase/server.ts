import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let anon: SupabaseClient | null = null;

/** 읽기 전용 클라이언트 (anon 키 + RLS). 공개된 질문·숨기지 않은 답변만 보인다. */
export function db(): SupabaseClient {
  if (!anon) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 없어요 (.env.local)");
    anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return anon;
}
