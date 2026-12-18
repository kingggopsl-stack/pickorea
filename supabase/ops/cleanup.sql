-- 개인정보 자동 정리: 하루 한 번 (한국 시각 04:10). SQL Editor 에서 한 번 실행한다. 다시 실행해도 된다.
-- dev(beta)·운영(prod)·v1(public) 을 함께 정리한다. 아직 없는 스키마·표는 건너뛰고, prod 는 설치한 다음 날부터 저절로 포함된다.
-- 지우는 것 (개인정보처리방침 2번과 같아야 한다)
--   ① 7일이 지난 IP 해시 (답은 그대로)
--   ② 답·좋아요·신고가 없고 회원과 이어지지 않은, 1년 동안 참여하지 않은 기기
--   ③ 로그인만 하고 하루가 지나도록 가입을 마치지 않은 로그인 계정 (beta·prod 어디에도 회원 정보가 없을 때만)

create extension if not exists pg_cron;

-- API 로 열지 않는 공간. 이 안의 함수는 예약 작업(postgres)만 부른다
create schema if not exists ops;
revoke all on schema ops from public, anon, authenticated, service_role;

create or replace function ops.cleanup()
returns jsonb language plpgsql set search_path = '' as $$
declare
  s text; n int; r jsonb := '{}';
  v_where text := ''; v_profiles int := 0;
begin
  foreach s in array array['beta', 'prod', 'public'] loop
    if to_regclass(s || '.answers') is not null then
      execute format('update %I.answers set ip_hash = null
                      where ip_hash is not null and created_at < now() - interval ''7 days''', s);
      get diagnostics n = row_count;
      r := r || jsonb_build_object(s || '_ip', n);
    end if;

    if to_regclass(s || '.devices') is not null then
      execute format('delete from %1$I.devices d
                      where d.user_id is null and d.last_seen_at < now() - interval ''1 year''
                        and not exists (select 1 from %1$I.answers a where a.device_id = d.device_id)
                        and not exists (select 1 from %1$I.likes   l where l.device_id = d.device_id)
                        and not exists (select 1 from %1$I.reports p where p.device_id = d.device_id)', s);
      get diagnostics n = row_count;
      r := r || jsonb_build_object(s || '_devices', n);
    end if;

    if to_regclass(s || '.profiles') is not null then
      v_profiles := v_profiles + 1;
      v_where := v_where || format(' and not exists (select 1 from %I.profiles p where p.user_id = u.id)', s);
    end if;
  end loop;

  -- 회원 표를 하나도 찾지 못하면 계정은 건드리지 않는다
  if v_profiles > 0 then
    execute 'delete from auth.users u
             where greatest(u.created_at, coalesce(u.last_sign_in_at, u.created_at)) < now() - interval ''1 day''' || v_where;
    get diagnostics n = row_count;
    r := r || jsonb_build_object('accounts', n);
  end if;
  return r;
end $$;
revoke all on function ops.cleanup() from public, anon, authenticated, service_role;

-- 같은 이름이면 덮어쓴다. 시각은 UTC (19:10 = 한국 04:10)
select cron.schedule('pickorea-cleanup', '10 19 * * *', 'select ops.cleanup()');

-- 지금 한 번 실행하고 지운 개수를 보여 준다
select ops.cleanup() as "지운 개수";
