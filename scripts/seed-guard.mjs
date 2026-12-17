// 가짜 데이터를 넣어도 되는 환경인지 확인한다. 안 되면 이유를, 되면 null 을 돌려준다.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;

function host(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

/** Supabase 프로젝트 ref. API 주소(https://<ref>.supabase.co)와 DB 주소(db.<ref>..., postgres.<ref>@pooler) 모두 */
export function projectRef(url = "") {
  return /(?:\/\/|db\.)([a-z0-9]{20})\.supabase\.co/.exec(url)?.[1] ?? /\/\/postgres\.([a-z0-9]{20})[:@]/.exec(url)?.[1] ?? null;
}

export function seedBlockReason(env) {
  if (env.APP_ENV !== "dev") return `APP_ENV 가 dev 가 아니에요 (지금: ${env.APP_ENV || "비어 있음"})`;
  const api = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const dbUrl = env.DATABASE_URL ?? "";
  if (!api || !dbUrl) return "NEXT_PUBLIC_SUPABASE_URL 과 DATABASE_URL 이 모두 있어야 해요";
  const apiLocal = LOCAL.test(host(api));
  const dbLocal = LOCAL.test(host(dbUrl));
  if (apiLocal && dbLocal) return null;

  const prod = projectRef(env.PROD_SUPABASE_URL);
  if (!prod) return "PROD_SUPABASE_URL 이 비어 있어서 prod 인지 확인할 수 없어요. pickorea-prod 주소를 먼저 적어 주세요";
  const [a, d] = [projectRef(api), projectRef(dbUrl)];
  if (a === prod || d === prod || dbUrl.includes(prod) || api.includes(prod)) return "prod 주소예요. 가짜 데이터를 넣을 수 없어요";
  if (!a || a !== d) return "API 주소와 DB 주소가 같은 프로젝트가 아니에요";
  return null;
}
