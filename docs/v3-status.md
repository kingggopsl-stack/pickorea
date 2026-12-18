# Pickorea v3 진행 상황

브랜치 `v3-open` (`feat/v2.4-subnav` 위) · 기준 `docs/handoff/pickorea-v2-local-handoff.md` V3 장, `docs/handoff/pickorea-v3-결정사항.md` · 시작 2026-12-17

## 결정 (2026-12-17)

- **DB**: 지금 Supabase 프로젝트(`beta` 스키마) = dev. prod 는 새 프로젝트 `pickorea-prod`(`public` 스키마)
- **일정 조정**: 12/19 00:00 (12/18 에 12/20 에서 당김) 에 `pickorea-prod` 생성 → www 를 prod 로 옮김 → 그다음 dev 에 가짜 데이터 시드. 그 전까지 www 도 dev DB 를 쓰므로 가짜 데이터를 넣지 않는다
- **prod 시작 데이터**: `seed_base.sql` + 질문 CSV 만. 지금 DB 의 답은 옮기지 않는다 (12/4 이후 답 6개도 시험용)
- **브랜치**: 12/19 prod 전환 전까지 `v3-open` 을 `main` 에 합치지 않는다. `pickorea-prod` 는 운영자가 만들고, 그 전까지 prod 작업은 준비만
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
| `main` | www.fly.or.kr (fly.or.kr 은 www 로 이동), pickorea.vercel.app | dev 프로젝트 `beta` → 12/19 부터 `pickorea-prod` |
| `v3-open` | dev.fly.or.kr | dev 프로젝트 `beta` |

**푸시하면 자동으로 배포된다**: `main` 푸시 → www, `v3-open` 푸시 → dev. Vercel 설정값(`createDeployments: disabled`)은 꺼짐으로 보이지만 실제로는 배포가 만들어진다 (2026-12-08 main, 12-17 v3-open 에서 확인). `v3-open` 배포가 `beta` 스키마를 보도록 Vercel Preview(v3-open) 환경 변수 `NEXT_PUBLIC_DB_SCHEMA`, `NEXT_PUBLIC_SITE_URL` 을 넣어 두었다.

## 로그인·가입 (2026-12-17 개발, dev 는 구글·카카오 켜짐)

- 흐름: `/login` → 카카오·구글 → `/auth/callback` → 처음이면 `/welcome`(닉네임·필수 동의·선택 정보) → 기기 연결(`link_device`) → 원래 화면
- 로그인 버튼과 입구(내 페이지 띠, 설정, 티켓 저장 뒤)는 Supabase 에 켜 둔 방법만 자동으로 나온다 (`/auth/v1/settings`, 1분 안에 반영). 둘 다 꺼져 있으면 "준비 중"
- 세션은 httpOnly 쿠키 `pk_auth`, 갱신은 `src/proxy.ts`. 로그인하지 않은 방문에는 추가 요청이 없다
- "내 것"은 `owned_answers(device_id)` 로 읽는다 (이 기기 + 연결된 회원의 다른 기기). `answers.device_id` 로 직접 찾지 않는다
- 로그아웃·탈퇴하면 새 기기 ID 로 시작한다. 다른 회원이 쓰던 기기로 로그인해도 새 기기 ID 를 발급해 기록이 섞이지 않는다
- 연령대·성별을 고른 경우에만 `consent_demo = true`
- 관리자: `isAdminUser()` = ADMIN_EMAILS 에 있는 **구글** 계정. 가입·로그인할 때마다 `profiles.is_admin` 을 맞춘다. `/admin` 은 아래 관리자 화면 참고
- 약관·처리방침은 로그인 내용을 더한 초안 (법률 검토·시행일 전)

Supabase 대시보드 설정 (dev, prod 각각)
1. Authentication > URL Configuration > Redirect URLs: `https://dev.fly.or.kr/auth/callback`, `http://localhost:3000/auth/callback` (prod 는 오픈 도메인). Site URL 도 그 사이트 주소로
2. Google·카카오 개발자 콘솔의 리디렉션 주소: `https://<프로젝트 ref>.supabase.co/auth/v1/callback`
3. Authentication > Sign In / Providers: Google, Kakao 켜고 키 입력. Email 은 끈다 (쓰지 않음)
4. Vercel 환경 변수 `ADMIN_EMAILS`

## 관리자 화면 (2026-12-17 개발)

- 들어가는 곳: 관리자로 로그인 → 내 페이지 › 설정 › 관리자 (`/admin`). 관리자가 아니면 404
- 확인은 세 번: `src/proxy.ts`(ADMIN_EMAILS 의 구글 계정) → 화면·Server Action 의 `requireAdmin()`(+ `profiles.is_admin`) → DB 의 RLS·`assert_admin()`. 읽기·쓰기는 service_role 이 아니라 로그인한 관리자의 세션으로 한다
- 화면: 오늘 `/admin`, 질문 목록·작성·수정 `/admin/questions`, CSV `/admin/questions/import`, 오늘의 질문 `/admin/questions/today`, 에디터 픽 `/admin/editor-picks`
- 예약 발행은 시각으로 열리고 닫혀서 크론이 필요 없다. 관리자 화면의 상태도 시각으로 계산한다
- CSV 는 한 줄이라도 틀리면 전부 취소, 제목과 시작 시각이 같으면 건너뜀. `questions-100-draft.csv` 100개가 검사를 통과한다
- 에디터 픽은 답 목록 맨 아래에 "에디터 픽" 배지로 나온다. 결과 탭에서는 실제 답이 10개 미만이면 "아직 모으는 중" 아래 펼친 칸, 10개 이상이면 순위 아래 접힌 칸으로 나온다(번호 없이, "순위에는 들어가지 않아요"). 읽기 `queries.ts` 의 `getEditorPick()`
- **12/19 전환 전 주의**: www(v2.3 코드)가 같은 DB 를 본다. 지금 열려 있는 질문에 에디터 픽을 넣거나 질문을 바로 열면 www 에도 배지 없이 나온다
- 아직 없는 화면: 주제·시리즈

## 신고·답변 항목 정리 화면 (2026-12-18 개발)

- 신고 `/admin/reports`: 신고·보류(도배 제한)된 답. [보이기]·[숨기기]·[문제없음]을 누르면 '처리한 것'으로 옮겨지고(`answers.reviewed_at`), 그 뒤 새 신고가 오면 다시 올라온다. 신고 3건 자동 숨김은 그대로
- 답변 항목 정리 `/admin/merges`: `merge_candidates` 의 검토 전 쌍. 이미 합쳐진 항목은 남은 항목으로 보여 주고 같은 항목이 된 쌍은 뺀다. [합치기] = `status = merged`(트리거가 언급 많은 쪽으로 합침, 되돌릴 수 없음), [따로 두기] = `kept`(처리한 것에서 [다시 검토] 가능). 판단 기준은 화면의 '판단 기준 보기'(`docs/merge-guide.md` 요약)
- DB: `20261218000001_moderation.sql` = 열 `answers.reviewed_at` + 관리자 함수 `admin_report_queue(p_state, p_limit)`(옛 `(p_limit)` 대신), `admin_review_answer`, `admin_merge_queue`. **dev 는 `supabase/beta/beta_moderation.sql` 을 SQL Editor 에서 한 번 실행**. 실행 전에는 두 화면에 "DB 준비가 아직 안 됐어요"가 나오고 나머지는 된다

## 하단 탭 4개·홈·코리아픽 화면 (2026-12-17 개발)

- 하단 탭: 홈 · 둘러보기 · 코리아픽 · 내 페이지 (`Gnb`, 규칙 `src/lib/gnb.ts`). 화면 아래에 붙는 흰 바. 상세·로그인·관리자·`/ask` 에서는 숨긴다
- 결과 탭은 없앴다: 마감된 질문은 둘러보기 › 결과 나옴 `/c/[all|카테고리]?status=closed&sort=new|popular`. 옛 주소 `/results` 는 그리로, `/results?f=mine` 은 `/me?s=closed` 로 옮긴다
- 새 결과 빨간 점은 내 페이지 탭에 붙고, 내 리스트를 열면 꺼진다 (그 리스트에 "결과 나왔어요")
- 홈 순서: 슬로건·실시간 줄 → 캐러셀 → 결과 알림 → 지금 인기 → 결과 나온 질문(최신 6개) → 코리아픽(최신 5편) → 키워드 → 소개. 내용이 없는 칸은 통째로 빠진다
- 코리아픽 목록 `/pick`(`?theme=travel|food|product|content`), 상세 `/pick/[slug]`. 부품 `src/components/pick/*`, 문구 규칙 `src/lib/picks.ts`. 발행된 편만 읽는다(RLS). `pick_type = editor` 편은 순위 숫자·참여자 수·비율을 보여 주지 않는다
- 제휴 링크가 있으면 글 첫머리에 고지하고 링크에 "제휴" 칩과 `rel="sponsored"` 를 붙인다
- 카테고리 `hobby` 이름: 취미와 라이프스타일
- 아직 없는 것: 코리아픽 OG 이미지(지금은 커버 사진을 쓴다), 세그먼트 편 화면 공개

## 관리자 코리아픽 작성 (2026-12-17 개발)

- `/admin/picks`(목록) → `/admin/picks/new`(질문 고르기, 후보·답 많은 순) → `/admin/picks/[id]`(작성) → `/admin/picks/[id]/preview`(미리보기·발행). 규칙 `src/lib/admin/pick.ts`, 쓰기 `src/app/actions/adminPicks.ts`
- 질문을 고르면 제목·유형·1~3위가 채워진 초안이 생긴다. 답이 30개가 안 되면 에디터 편만 고를 수 있다
- 참여자 편 발행 조건: 실제 답 30개 이상, 질문 마감, 적어 둔 1~3위가 지금 순위와 같음. 다르면 "순위 다시 가져오기"(같은 항목의 글은 따라간다). 답 수·기준일은 발행할 때 DB 트리거가 정한다
- 발행한 뒤에는 글·사진·링크만 고친다(바로 반영). 순위·기준은 내린 뒤에, 주소는 한 번 발행하면 바꿀 수 없다
- 인용은 사이트에 보이는 실제 답의 한마디에서만 고른다. 답이 숨겨지면 인용도 사라진다
- 사진은 브라우저가 1600px JPEG 로 줄여 Supabase 저장소 `picks` 에 올린다. **dev 에 `supabase/beta/beta_pick_images.sql` 을 한 번 실행해야 올라간다** (prod 는 migrations 에 들어 있음). 안 하면 "사진 저장소가 아직 없어요"가 나오고 나머지는 된다
- 결과 카드 이미지(`/q/[id]/result-card`): 긴 질문에서 제목이 순위 칸에 가리던 것 고침

## prod 를 만들 때 순서 (12/19)

**자세한 순서·담당·되돌리기는 `docs/prod-cutover.md`.** 설치 SQL 은 `node supabase/prod/build.mjs` 가 만드는 `supabase/prod/prod_setup.sql`(마이그레이션 전체 + seed_base, 가짜 데이터 없음), 확인은 `supabase/prod/prod_check.sql`, 사이트 점검은 `node scripts/smoke.mjs <주소>`(읽기만).


1. `supabase/migrations/` 전체를 순서대로
2. `supabase/seed_base.sql` (주제 33개·금칙어)
3. 구글·카카오 로그인 설정, Vercel Production 환경 변수 교체 → 배포 → 점검
4. 질문 CSV (`/admin/questions`)
5. dev 시드: `.env.local` 에 `APP_ENV=dev`, `PROD_SUPABASE_URL`, `DATABASE_URL` 을 넣고 `pnpm db:seed-dev` (확인만) → `--run`
