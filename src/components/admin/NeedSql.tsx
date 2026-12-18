import { CARD } from "./ui";

/** DB 에 신고·병합 함수가 아직 없을 때 (dev 는 supabase/beta/beta_moderation.sql 실행 전) */
export function NeedSql() {
  return (
    <p className={`${CARD} p-6 text-body text-ink-muted`}>
      DB 준비가 아직 안 됐어요. 개발 쪽에 <code>beta_moderation.sql</code> 실행을 요청해 주세요
    </p>
  );
}
