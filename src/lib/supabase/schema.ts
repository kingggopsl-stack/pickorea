/**
 * 앱이 읽고 쓰는 DB 스키마. 기본 public(운영 v1).
 * v2 베타는 같은 Supabase 프로젝트 안의 beta 스키마를 쓴다: NEXT_PUBLIC_DB_SCHEMA=beta (supabase/beta/README.md)
 * v3 운영은 prod, dev 는 beta. 같은 프로젝트라 로그인 계정(auth.users)과 저장소는 함께 쓴다 (docs/prod-cutover.md)
 */
export const DB_SCHEMA = process.env.NEXT_PUBLIC_DB_SCHEMA?.trim() || "public";
