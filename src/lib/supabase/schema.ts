/**
 * 앱이 읽고 쓰는 DB 스키마. 기본 public(운영 v1).
 * v2 베타는 같은 Supabase 프로젝트 안의 beta 스키마를 쓴다: NEXT_PUBLIC_DB_SCHEMA=beta (supabase/beta/README.md)
 */
export const DB_SCHEMA = process.env.NEXT_PUBLIC_DB_SCHEMA?.trim() || "public";
