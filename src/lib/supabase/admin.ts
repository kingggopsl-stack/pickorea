import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DB_SCHEMA } from "./schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let admin: SupabaseClient<any, any> | null = null;

/**
 * 서버 전용 클라이언트 (service_role). 쓰기 RPC와 "내 답"(device_id 기준) 조회에만 쓴다.
 * 절대 클라이언트 컴포넌트로 넘기지 않는다.
 */
export function adminDb() {
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY 가 없어요 (.env.local)");
    admin = createClient(url, key, { db: { schema: DB_SCHEMA }, auth: { persistSession: false, autoRefreshToken: false } });
  }
  return admin;
}
