# Pickorea v3 진행 상황

브랜치 `v3-open` (`feat/v2.4-subnav` 위) · 기준 `docs/handoff/pickorea-v2-local-handoff.md` V3 장, `docs/handoff/pickorea-v3-결정사항.md` · 시작 2026-12-17

## 결정 (2026-12-17)

- **DB**: 지금 Supabase 프로젝트(`beta` 스키마) = dev. prod 는 새 프로젝트 `pickorea-prod`(`public` 스키마)
- **일정 조정**: 12/20 에 `pickorea-prod` 생성 → www 를 prod 로 옮김 → 그다음 dev 에 가짜 데이터 시드. 그 전까지 www 도 dev DB 를 쓰므로 가짜 데이터를 넣지 않는다
- **prod 시작 데이터**: `seed_base.sql` + 질문 CSV 만. 지금 DB 의 답은 옮기지 않는다 (12/4 이후 답 6개도 시험용)
- **브랜치**: 12/20 prod 전환 전까지 `v3-open` 을 `main` 에 합치지 않는다. `pickorea-prod` 는 운영자가 만들고, 그 전까지 prod 작업은 준비만
- **관리자**: `ADMIN_EMAILS`(구글 로그인 계정) → 서버가 `profiles.is_admin` 에 적음. 화면·서버(proxy, 액션·API)·RLS 세 곳에서 확인. 2단계 인증은 오픈 뒤
- **? 버튼**: 첫 방문 팝업을 다시 연다 ("이용 방법" 시트는 설정에만)
- 오늘의 질문은 `featured_on`(날짜) 유지, `is_today` 는 만들지 않음. 질문 공개는 시각으로 정하고 크론은 `status` 만 맞춤

## DB

- `20261217000001_v3.sql` 을 2026-12-17 dev(`beta_v3.sql`)에 적용. 적용 전후 API 호출 92개 결과 같음
- CSV 열 → DB: `placeholder_hint` = `questions.placeholder`, `period_days` = `closes_at` 계산. `group` 은 저장하지 않음. 등록 함수 `admin_import_questions(jsonb)`
- `korea_picks` 는 `questions` 로 가는 FK 가 둘이라 묶어 읽을 때 FK 이름을 적는다

## 브랜치와 도메인

| 브랜치 | 도메인 | DB |
| --- | --- | --- |
| `main` | www.fly.or.kr (fly.or.kr 은 www 로 이동), pickorea.vercel.app | dev 프로젝트 `beta` → 12/20 부터 `pickorea-prod` |
| `v3-open` | dev.fly.or.kr | dev 프로젝트 `beta` |

**푸시하면 자동으로 배포된다**: `main` 푸시 → www, `v3-open` 푸시 → dev. Vercel 설정값(`createDeployments: disabled`)은 꺼짐으로 보이지만 실제로는 배포가 만들어진다 (2026-12-08 main, 12-17 v3-open 에서 확인). `v3-open` 배포가 `beta` 스키마를 보도록 Vercel Preview(v3-open) 환경 변수 `NEXT_PUBLIC_DB_SCHEMA`, `NEXT_PUBLIC_SITE_URL` 을 넣어 두었다.

## prod 를 만들 때 순서 (12/20)

1. `supabase/migrations/` 전체를 순서대로
2. `supabase/seed_base.sql` (주제 21개·금칙어)
3. 구글·카카오 로그인 설정, Vercel Production 환경 변수 교체 → 배포 → 점검
4. 질문 CSV (`/admin/questions`)
5. dev 시드: `.env.local` 에 `APP_ENV=dev`, `PROD_SUPABASE_URL`, `DATABASE_URL` 을 넣고 `pnpm db:seed-dev` (확인만) → `--run`
