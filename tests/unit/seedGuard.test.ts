import { describe, expect, it } from "vitest";
// @ts-expect-error 타입 없는 스크립트 모듈
import { seedBlockReason } from "../../scripts/seed-guard.mjs";

const DEV = "devdevdevdevdevdevde";
const PROD = "prodprodprodprodprod";
const api = (ref: string) => `https://${ref}.supabase.co`;
const dbUrl = (ref: string) => `postgresql://postgres:pw@db.${ref}.supabase.co:5432/postgres`;
const pooler = (ref: string) => `postgresql://postgres.${ref}:pw@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres`;
const ok = { APP_ENV: "dev", NEXT_PUBLIC_SUPABASE_URL: api(DEV), DATABASE_URL: dbUrl(DEV), PROD_SUPABASE_URL: api(PROD) };

describe("가짜 데이터 시드 차단", () => {
  it("dev 주소면 허용", () => {
    expect(seedBlockReason(ok)).toBeNull();
    expect(seedBlockReason({ ...ok, DATABASE_URL: pooler(DEV) })).toBeNull();
    expect(seedBlockReason({ APP_ENV: "dev", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres" })).toBeNull();
  });
  it.each([
    ["APP_ENV 가 prod", { APP_ENV: "prod" }],
    ["APP_ENV 가 비어 있음", { APP_ENV: undefined }],
    ["API 가 prod", { NEXT_PUBLIC_SUPABASE_URL: api(PROD) }],
    ["DB 가 prod", { DATABASE_URL: dbUrl(PROD) }],
    ["DB pooler 가 prod", { DATABASE_URL: pooler(PROD) }],
    ["둘 다 prod", { NEXT_PUBLIC_SUPABASE_URL: api(PROD), DATABASE_URL: dbUrl(PROD) }],
    ["prod 주소를 모름", { PROD_SUPABASE_URL: "" }],
    ["DB 주소 없음", { DATABASE_URL: "" }],
    ["API 만 로컬", { NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321", DATABASE_URL: dbUrl(PROD) }],
  ])("%s → 거절", (_name, patch) => {
    expect(seedBlockReason({ ...ok, ...patch })).toBeTruthy();
  });
});
