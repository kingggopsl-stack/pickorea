# 운영 DB 전환 (12/20 예정, 늦어질 수 있음) 순서

www.fly.or.kr 을 v2.3 + dev DB(`beta`)에서 **v3 + 새 운영 DB(같은 프로젝트의 `prod` 스키마)** 로 옮긴다.
담당: **사람** = 운영자(대시보드에서 직접), **Claude** = 로컬 Claude Code(사람이 승인한 뒤).

## 전환하면 바뀌는 것

- www 가 v3 화면(하단 탭 4개, 로그인, 코리아픽)으로 바뀐다
- 지금 www 에 쌓인 답은 새 DB 로 옮기지 않는다 (12/17 결정: 시험용). 예전 방문자의 "내 리스트"는 비어 보인다
- 질문은 CSV 로 넣고, 첫 질문은 **12/21 09:00** 에 열린다. 그 전까지 www 홈에는 "지금 열려 있는 질문이 없어요. 곧 새 질문이 올라와요"가 보인다 (빈 DB 에서 화면이 깨지지 않는 것은 확인함)
- dev.fly.or.kr 은 그대로 dev DB(`beta`)를 쓴다. 전환 뒤에는 dev 에 시험 데이터를 넣어도 www 에 보이지 않는다

## 전날까지 (Claude)

- [ ] `v3-open` 단위 테스트·타입 검사·빌드 통과, dev 점검 `node scripts/smoke.mjs https://dev.fly.or.kr`
- [ ] `node supabase/prod/build.mjs` 로 `supabase/prod/prod_setup.sql` 을 최신 마이그레이션으로 다시 만듦

- [ ] **시행일 정하기 (운영자에게 알림)**: `/terms` `/privacy` `/rules` 의 "초안 · 시행일 미정"과 처리방침 10번 변경 이력을 바꾼다. 법률 검토, Google Analytics 보관 기간 확인도 이때
- [ ] `supabase/ops/cleanup.sql` 을 SQL Editor 에서 한 번 실행했는지 확인 (사람). prod 는 설치한 다음 날부터 저절로 포함된다

## 1. 운영용 공간 만들기 (사람, `pickorea` 프로젝트)

1. SQL Editor → New query → `supabase/prod/prod_setup.sql` 전체를 붙여 넣고 Run (`prod` 스키마를 새로 만든다. 두 번 실행하면 아무것도 바꾸지 않고 멈춘다)
2. 같은 곳에서 `supabase/prod/prod_check.sql` 실행 → `ok` 열이 모두 true
3. Project Settings → Data API → Exposed schemas 에 `prod` 를 **추가**한다. 이미 있는 `beta` 는 빼지 않는다 (빼면 www·dev 가 멈춘다)

## 2. 로그인 설정 (사람)

1. Authentication → URL Configuration → Redirect URLs 에 `https://www.fly.or.kr/auth/callback` **추가** (dev 주소는 그대로), Site URL 은 `https://www.fly.or.kr`
2. 구글·카카오 키와 콜백 주소는 dev 와 같은 프로젝트라 바꿀 것이 없다
3. (오픈 전) Google OAuth 동의 화면 "앱 게시"

## 3. Vercel 운영 환경 변수 (Claude, 사람 승인)

Production 환경만 바꾼다. Preview(v3-open = dev)는 그대로. 값은 Bash 에서 `printf` 로 넣는다(PowerShell 은 값 앞에 BOM 이 붙는다).

| 이름 | 지금 | 바꿀 값 |
| --- | --- | --- |
| `NEXT_PUBLIC_DB_SCHEMA` | `beta` | `prod` |
| `ADMIN_EMAILS` | 없음 | dev 와 같은 관리자 구글(Gmail) 계정. 카카오·이메일 로그인은 관리자로 보지 않는다 |

나머지(Supabase 주소·키, SITE_URL, GA, IP_HASH_SALT)는 그대로. 환경 변수는 새 배포에만 적용된다. 4단계 배포 전까지 www 는 그대로다.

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

- [ ] `docs/v3-status.md` 브랜치 표 갱신, 이후 `main` 은 운영 배포용
- 가짜 데이터는 이 프로젝트에 넣지 않는다. PC 의 로컬 Supabase(Docker)에만 넣는다 (`scripts/seed-guard.mjs` 가 막는다: `PROD_SUPABASE_URL` 은 이 프로젝트 주소)

## 되돌리기

- **화면이 깨지면**: Vercel → Deployments → 전환 전 Production 배포 → Instant Rollback. 배포마다 그때의 환경 변수가 묶여 있어 www 가 v2.3 + `beta` 로 돌아간다
- **처음부터 다시**(오픈 전, 답이 없을 때만): `drop schema prod cascade;` 뒤 1단계부터. `beta` 는 영향이 없다

## 같은 프로젝트를 함께 쓸 때 (dev = `beta`, 운영 = `prod`)

| 나뉘는 것 | 함께 쓰는 것 |
| --- | --- |
| 질문·답·순위·신고·기기·회원 정보(profiles)·관리자 권한 | 로그인 계정(auth.users), 서버 성능, 용량·트래픽 한도, 장애·복구, API 키 |
| 코리아픽 사진 저장소(`picks` / `picks-prod`) | 로그인 설정(구글·카카오, 주소) |

- 로그인 계정이 공용이라 dev 에서는 탈퇴·가입 취소를 해도 로그인 계정을 지우지 않는다 (`src/app/actions/auth.ts`). www 탈퇴는 계정까지 지운다
- 새 마이그레이션은 `beta` 에 먼저, 확인 뒤 `prod` 에 따로 실행한다
- 유료로 옮길 때는 새 프로젝트에 `prod` 스키마를 옮기고 주소·키를 바꾼다. 로그인 계정도 같은 id 로 옮겨야 한다

## 결정 (2026-12-18)

- 전환은 **12/20**, 더 늦어질 수 있다. 첫 질문이 12/21 09:00 에 열리므로, 그 뒤로 늦어지면 CSV 의 공개 시각을 다시 정한다
- 새 프로젝트를 만들지 않고 지금 프로젝트 안에 `prod` 스키마를 둔다 (무료 플랜은 켜져 있는 프로젝트가 사람당 2개까지인데 다 찼다)
- 도메인은 전환 때 www.fly.or.kr 그대로. 나중에 www.pickorea.co.kr 을 사서 옮기고 관리자 메일도 그 도메인으로 바꾼다
- Supabase 는 이용이 늘면 유료로 바꾸거나 직접 운영하는 서버로 옮기는 것을 검토한다

도메인을 옮길 때 바꿀 것: Vercel 도메인과 `NEXT_PUBLIC_SITE_URL`, Supabase Site URL·Redirect URLs, 구글·카카오 콘솔에 등록한 사이트 도메인, `ADMIN_EMAILS`(새 주소의 구글 계정), 옛 주소에서 새 주소로 이동
