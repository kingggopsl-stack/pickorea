# 운영 DB 전환 (2026-12-19 00:00) 순서

www.fly.or.kr 을 v2.3 + dev DB(`beta`)에서 **v3 + 새 운영 DB(`pickorea-prod`, `public`)** 로 옮긴다.
담당: **사람** = 운영자(대시보드에서 직접), **Claude** = 로컬 Claude Code(사람이 승인한 뒤).

## 전환하면 바뀌는 것

- www 가 v3 화면(하단 탭 4개, 로그인, 코리아픽)으로 바뀐다
- 지금 www 에 쌓인 답은 새 DB 로 옮기지 않는다 (12/17 결정: 시험용). 예전 방문자의 "내 리스트"는 비어 보인다
- 질문은 CSV 로 넣고, 첫 질문은 **12/21 09:00** 에 열린다. 그 전까지 www 홈에는 "지금 열려 있는 질문이 없어요. 곧 새 질문이 올라와요"가 보인다 (빈 DB 에서 화면이 깨지지 않는 것은 확인함)
- dev.fly.or.kr 은 그대로 dev DB(`beta`)를 쓴다. 전환 뒤에는 dev 에 시험 데이터를 넣어도 www 에 보이지 않는다

## 전날까지 (Claude)

- [ ] `v3-open` 단위 테스트·타입 검사·빌드 통과, dev 점검 `node scripts/smoke.mjs https://dev.fly.or.kr`
- [ ] `node supabase/prod/build.mjs` 로 `supabase/prod/prod_setup.sql` 을 최신 마이그레이션으로 다시 만듦

## 1. 새 Supabase 프로젝트 (사람)

1. Supabase 에서 새 프로젝트 `pickorea-prod`, 지역 **Seoul (ap-northeast-2)**. DB 비밀번호는 따로 보관
   - 무료 플랜은 **켜져 있는 프로젝트가 사람당 2개**까지다(소유자·관리자인 조직을 모두 합쳐 센다. 새 조직을 만들어도 늘지 않는다). 멈춘(paused) 프로젝트는 세지 않는다
   - 12/18 확인: 2개가 모두 켜져 있어 지금은 새로 만들 수 없다. 하나를 멈추거나 유료(Pro)로 올린 뒤 만든다
2. SQL Editor → New query → `supabase/prod/prod_setup.sql` 전체를 붙여 넣고 Run (빈 프로젝트에서만 돈다. 두 번 실행하면 멈춘다)
3. 같은 곳에서 `supabase/prod/prod_check.sql` 실행 → `ok` 열이 모두 true
4. Project Settings → API 에서 Project URL, anon 키, service_role 키를 확인한다 (Claude 에게 붙여 넣지 말고 5단계에서 직접 넣거나, Claude 가 넣을 때 그 자리에서 입력)

## 2. 로그인 설정 (사람)

1. Authentication → URL Configuration
   - Site URL: `https://www.fly.or.kr`
   - Redirect URLs: `https://www.fly.or.kr/auth/callback`
2. Authentication → Sign In / Providers
   - Google, Kakao 켜기. 키는 dev 프로젝트와 같은 것을 써도 된다
   - Email 끄기
3. 각 개발자 콘솔에 새 프로젝트의 돌아올 주소를 **추가**한다 (dev 주소는 지우지 않는다)
   - `https://<새 프로젝트 ref>.supabase.co/auth/v1/callback`
   - Google Cloud Console → 사용자 인증 정보 → OAuth 클라이언트 → 승인된 리디렉션 URI
   - 카카오 개발자 → 내 애플리케이션 → 카카오 로그인 → Redirect URI
4. (오픈 전) Google OAuth 동의 화면 "앱 게시"

## 3. Vercel 운영 환경 변수 (Claude, 사람 승인)

Production 환경만 바꾼다. Preview(v3-open = dev)는 그대로. 값은 Bash 에서 `printf` 로 넣는다(PowerShell 은 값 앞에 BOM 이 붙는다).

| 이름 | 지금 | 바꿀 값 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | dev 프로젝트 | pickorea-prod 주소 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | dev | pickorea-prod anon 키 |
| `SUPABASE_SERVICE_ROLE_KEY` | dev | pickorea-prod service_role 키 |
| `NEXT_PUBLIC_DB_SCHEMA` | `beta` | `public` |
| `ADMIN_EMAILS` | 없음 | 관리자 주소 (새로 추가). **그 주소로 만든 구글 계정**이어야 한다. 카카오·이메일 로그인은 관리자로 보지 않는다. 쉼표로 여러 개 가능 |
| `IP_HASH_SALT` | dev 와 같음 | 새 무작위 값 (권장) |
| `NEXT_PUBLIC_SITE_URL` | `https://www.fly.or.kr` | 그대로 |
| `NEXT_PUBLIC_GA_ID` | GA4 ID | 그대로 |

환경 변수는 새 배포에만 적용된다. 4단계 배포 전까지 www 는 그대로다.

## 4. www 배포 (Claude, 사람 승인)

1. `v3-open` 을 `main` 에 합치고 푸시 → www 자동 배포
2. 배포가 끝나면 `node scripts/smoke.mjs https://www.fly.or.kr` → 모두 통과
   - 지금(v2.3)은 /pick·/login·/about 등이 404 라 8개가 실패한다. 모두 통과하면 v3 가 올라간 것
   - 질문이 아직 안 열렸으면 질문 화면 점검은 건너뛴다

## 5. 운영 시작 (사람)

1. www 에서 관리자 구글 계정으로 로그인 → 내 페이지 › 설정 › 관리자
2. 질문 관리 › CSV 등록 → `questions-100-draft.csv` (검수한 것)
3. 오늘의 질문 › 12/21 부터 지정
4. 다른 계정으로 로그인해 보고 /admin 이 404 인지 확인

## 6. 전환 뒤 (Claude)

- [ ] dev 시험 데이터: `.env.local` 에 `APP_ENV=dev`, `PROD_SUPABASE_URL`(새 프로젝트 주소, 키는 넣지 않음), `DATABASE_URL`(dev) → `pnpm db:seed-dev`(확인만) → 사람 확인 → `--run`
- [ ] `docs/v3-status.md` 브랜치 표 갱신, 이후 `main` 은 운영 배포용

## 되돌리기

- **화면이 깨지면**: Vercel → Deployments → 전환 전 Production 배포 → Instant Rollback. 배포마다 그때의 환경 변수가 묶여 있어 www 가 v2.3 + dev DB 로 돌아간다
- dev DB(`beta`)의 예전 데이터는 지우지 않으므로 되돌려도 그대로다. 12/31 오픈 뒤 안정되면 정리한다
- 새 DB 를 처음부터 다시: pickorea-prod 를 지우고 새로 만들어 1단계부터 (질문 CSV 만 다시 넣으면 된다)

## 결정 (2026-12-18)

- 전환 시각은 **12/19 00:00**. 그때부터 12/21 09:00 까지 www 에 열린 질문이 없다. 1~3단계는 그 전에 끝내 둔다
- 도메인은 전환 때 www.fly.or.kr 그대로. 나중에 www.pickorea.co.kr 을 사서 옮기고 관리자 메일도 그 도메인으로 바꾼다
- Supabase 는 이용이 늘면 유료로 바꾸거나 직접 운영하는 서버로 옮기는 것을 검토한다

도메인을 옮길 때 바꿀 것: Vercel 도메인과 `NEXT_PUBLIC_SITE_URL`, Supabase Site URL·Redirect URLs, 구글·카카오 콘솔에 등록한 사이트 도메인, `ADMIN_EMAILS`(새 주소의 구글 계정), 옛 주소에서 새 주소로 이동
