# Pickorea v2 진행 상황

브랜치 `v2-ab` · 기준 문서 `docs/pickorea-v2-local-handoff.md` · 시작 2026-12-06

`main`(www.fly.or.kr, 운영 v1)은 건드리지 않는다. v2 는 이 브랜치에서만 작업하고, 베타 공개 전에 DB 적용 방식을 정한다(아래 "남은 결정").

## 0. 방향 변경 (2026-12-06 저녁)

- **3안(C) 보류, 1안 단일 화면.** A/B 배정(`pk_variant`, `?v=`, `NEXT_PUBLIC_AB_MODE`)과 C안 코드를 뺐다. 보류 시점 전체는 태그 `v2-ab-c-hold`
- **1안 UI 시안 v2.1 반영** (캔버스 맨 윗줄 5장: 홈·답 작성·취향 비교·결과·보관함)
- **속도**: 운영에서 클릭·이동이 느렸던 원인은 서버 함수가 미국 동부(`iad1`)에서 돌고 DB 는 서울(`ap-northeast-2`)에 있어서, 화면마다 3~4번의 DB 왕복이 태평양을 건넌 것. `vercel.json` 에 `regions: ["icn1"]`, 로더 왕복 축소, 탭 전환 스켈레톤
- **운영 전환 완료 (2026-12-07)**: beta 를 운영 최신 데이터로 다시 복사(`beta_refresh.sql`, 답변 175개 일치 확인) → `v2-ab` 를 `main` 에 병합(cb37f76) → 운영 배포. Production env `NEXT_PUBLIC_DB_SCHEMA=beta`. 서버 icn1, 페이지 응답 0.2~0.3초(전 1.3~2.0초)
- 되돌리기: Production env 를 `public` 으로 + main 되돌림 → v1 (public 데이터는 그대로)
- 주의: Vercel 프로젝트의 Git 자동 배포가 꺼져 있다(`createDeployments: disabled`). main 푸시만으로는 운영 배포가 안 됨

## 0-1. v2.3 반영 (2026-12-07)

인계 문서가 v2.3으로 바뀜([v2.3] > [v2.2]). 결정: 오늘의 질문은 `questions.featured_on`(날짜) 지정, 없으면 가장 최근에 열린 질문 / 티켓 저장은 기존 리스트 카드(`/a/[id]/card`)를 티켓 모양으로 교체 / 주제 태그는 `question_topics` 로 옮기고 초기 태그 14개를 질문 제목으로 연결(`build.mjs` 의 `TOPIC_MAP`, 운영에서 Supabase 표로 수정).

| 영역 | 한 일 |
| --- | --- |
| 홈 | 슬로건 h1 + 실시간 참여 줄(10명 미만이면 숫자 없음) → 캐러셀 4슬롯(오늘의 질문·인기 1위 24h·새 질문·마감 임박 24h, 겹치면 다음 후보) → 결과 알림 → 지금 인기(카테고리 탭, 1위 큰 카드 "+n 오늘", 2~5위 판, 모두 보기 → S8, 협찬 제외) → 결과 나온 질문(흰 카드 가로) → 많이 찾는 키워드(상위 3개 검정) |
| 첫 방문 | 검정 카드 → 바텀시트 팝업, [먼저 둘러볼게요] 후 ? 말풍선 1회, ?로 다시 열기 |
| S4 | 취향 티켓(No. = 질문 내 몇 번째 답, 84px 겹친 사람, 절취선, 내 항목 순위·막대, 이름·날짜) + [이 티켓 저장하기][링크 복사][Threads][이름 바꾸기], 겹친 답 카드 = 왼쪽 개수 + 겹친/다른 항목 칩 |
| S6 | 상태 탭(전체·진행 중·결과 나옴) + 정렬(최근 참여·많이 겹친·마감 임박), 표 카드, "n일 전 참여 · 남과 n개 겹침"(남과 겹침 = 내 항목 중 2명 이상 적은 항목 수), ··· 메뉴(수정·삭제)는 유지 |
| S8 | 신규 `/c/[id]`, `/t/[slug]` |
| 삭제 | 새 질문 섹션, 홈 인기 답 카드 섞기(`listPopularAnswers`), FeatureCard, 첫 방문 검정 카드, S4 레드 테두리 카드, `ListShareActions`. 카테고리 타일 영역·`category_counts` 는 만들지 않음 |
| DB | `20261207000001_v23.sql`: featured_on, question_topics(+RLS), answers(question_id, created_at) 인덱스, `kst_today_start`·`live_stats`·`today_answer_counts`·`topic_trends`. 운영 beta 에는 `supabase/beta/beta_v23.sql` (추가만, 두 번 실행해도 됨, PGlite 로 확인) |
| 이벤트 | onboarding_cta, help_open, carousel_swipe/click, hot_click, hot_tab_click, live_line_view, result_rail_click, keyword_click, list_view, vault_filter, vault_sort, ticket_save |

운영 반영: 2026-12-07 `beta_v23.sql` 실행 → main 병합(9c708fe) → 운영 배포, www.fly.or.kr 확인.
사고: `question_topics` 가 생기자 운영 코드의 `topic:topics(name)` 임베드가 모호해져(PostgREST "more than one relationship") 운영이 약 20~30분 오류 화면. `topics!questions_topic_id_fkey(name)` 핫픽스(5dba63c)로 복구. 교훈: 운영 DB SQL 은 실행 전에 지금 운영 코드의 읽기를 새 스키마로 확인한다.

E2E 는 이제 로컬도 운영 DB(beta)를 읽으므로 쓰기 테스트(답 등록·삭제)는 돌리지 않았다. 읽기 테스트(자동완성·결과 탭·S8·이미지)만 통과 확인.

## 0-2. 표기 가이드 (2026-12-07)

사용자 결정: 순위 표시 이름 = **가장 많이 쓰인 표기**, 오타 안내는 추천만 하고 [그대로 두기]면 쓴 대로 등록.

| 경우 | 동작 |
| --- | --- |
| 띄어쓰기·대소문자·기호만 다름 (무빙시즌2 / 무빙 시즌 2) | 정리값이 같아 자동으로 같은 항목 (기존) |
| 한글 오타·맞춤법 변형 (떡뽁이, 자장면, 김치찌게, 순댓국) | 자모로 풀어 편집 거리 1(자모 8개 이상 2)까지 "혹시 ○○인가요?" 추천 + 병합 검토 목록. 숫자가 다르면(시즌1/2) 제외, 자모 6개 미만 제외 |
| 다른 말·줄임말 (아아/아이스 아메리카노) | 운영자 병합 (merge_candidates) |
| 표시 이름 | answer_items 가 바뀔 때마다 그 항목에서 가장 많이 쓰인 원문(같으면 먼저 쓴 것). `items.display_locked = true` 면 고정 |

DB: `20261207000002_similar_display.sql` (`edit_distance`, `hangul_jamo`, `item_closeness`, find_similar_item·queue_merge_candidates 교체, refresh_display_name + answer_items 트리거). 트리거·검토 목록은 실패해도 답 등록을 막지 않게 예외를 삼킨다. 운영 beta 는 `beta_similar.sql`. 2026-12-07 운영 beta 에 실행. 읽기 호출로 확인: 김치젼 → 김치전 추천(0.88), 떡볶이/떡뽁이 0.75, 피자/비자 0, 사이트 정상. 답 등록 시 트리거는 운영 쓰기가 필요해 아직 미확인(실패해도 등록은 막지 않음). 규칙 표본 검사(JS 동등 구현): 오타 10쌍 모두 잡힘, 따로여야 할 22쌍 중 치즈볼/치즈롤만 추천됨.

후속 (2026-12-08): 작성 시트 항목 칸 아래 안내 한 줄 `copy.compose.spacingHint`("띄어쓰기가 달라도 같은 항목으로 모여요 · 목록에 있으면 골라 주세요", 오류가 있으면 오류 문구가 대신 보임). 운영자 기준 문서 `docs/merge-guide.md`. 운영 읽기 점검: 항목 63개 중 표기가 여럿인 것 4개(모두 정리값 같음), 소문자로 바뀐 이름은 `ditto - newjeans` 1개 → `supabase/beta/beta_fix_names.sql` 로 `Ditto - NewJeans` 고정. 병합 검토 목록은 비어 있음.

## 0-3. v2.4 하단 메뉴 B안 · 결과 탭 · 서비스 소개 (2026-12-09, 브랜치 `feat/v2.4-gnb`)

기준: `pickorea-v2.4-handoff/HANDOFF.md` (두 가지만. 로그인·질문 제안 검수·관리자는 범위 밖). DB 변경 없음.

| 영역 | 한 일 |
| --- | --- |
| 하단 메뉴 | `Gnb` (홈 `/` · 둘러보기 `/c/all` · 결과 `/results` · 질문하기 `/ask` · 내 페이지 `/me`). 탭 화면(`/`, `/c/*`, `/t/*`, `/results`, `/ask`, `/me`, `/me/settings`)에만 보이고 질문 상세·답 상세·정책·`/about` 에서는 숨김(사용자 결정). 규칙은 `src/lib/gnb.ts` |
| 결과 점 | 내가 답한 질문 중 결과 공개(마감 + 답변 10개 이상, 홈 resultReady 와 같은 규칙) 중 결과 탭에서 안 본 것. 서버 `GET /api/me/results` → 기기 저장소 `pk_results_seen` 와 비교(세션 5분 캐시). 로그인 전이라 기기 기준 |
| 결과 탭 S10 | `/results` (내가 답한 질문, 기본) · `/results?chip=all` (마감된 질문 최신 마감순 30개). 홈의 "결과 나온 질문" 레일은 삭제 |
| 질문하기 | 질문 제안(S9)이 없어 `/ask` 는 "준비 중" 화면 |
| 내 페이지 | 보관함 제목만 "내 페이지" + 설정 아이콘. 탭(내 리스트·내 질문·취향 요약)은 질문 제안이 생길 때(사용자 결정) |
| 설정 | `/me/settings`: 계정(닉네임) / Pickorea(서비스 소개·이용 방법·문의하기) / 약관(+운영 원칙). 로그인·알림·로그아웃은 로그인 기능 때 |
| 소개 | `/about` (메타·OG 이미지, 하단 메뉴 없음, 뒤로 = 앱 안에서 왔으면 이전 화면·아니면 홈). 시안의 "가입 없이 3개 질문까지", "[질문하기]로 제안" 문구는 지금 동작에 맞게 바꿈. 시안 색은 `.pk-about` 변수 |
| 진입 3곳 | 홈 맨 아래 점선 띠·푸터(`?from=home_footer`), ? 이용 방법 시트(`help_sheet`), 설정(`settings`). ? 는 이제 이용 방법 시트를 열고 첫 방문 팝업은 그대로 |
| 이벤트 | gnb_click{tab}, result_tab_view{chip,new_count}(결과 탭), about_view{source}, about_cta_click. result_rail_click 삭제 |
| 테스트 | `tests/e2e/v24.spec.ts` (읽기 전용 14개 × 2기기), `tests/unit/resultsSeen.test.ts` |

## 0-4. v2.4 탭별 소메뉴 · 내 페이지 탭 3개 (2026-12-09, 브랜치 `feat/v2.4-subnav`, `feat/v2.4-gnb` 위)

기준: `pickorea-v2.4-subnav-handoff/HANDOFF-subnav.md`. DB 변경 없음. 하단 메뉴는 링크가 마지막 칩·정렬 주소를 기억하는 것만 바뀜.

| 영역 | 한 일 |
| --- | --- |
| 공통 | `SubnavChips`(칩 한 줄: tablist, sticky, 가로 넘김 + 오른쪽 32px 흐림, 선택 칩 자동 스크롤) · `SubnavLine`(작은 글자 줄). 세 탭 모두 한 번에 읽고 칩·정렬은 화면 안에서 바꾼 뒤 `history.replaceState` 로 주소만 맞춘다. query 해석은 `src/lib/subnav.ts`(잘못된 값 → 기본), 세션 기억 `pk_subnav:<tab>` |
| 둘러보기 | `/c/[all|카테고리]?sort=hot|new|closing`, 제목 "둘러보기"(뒤로 없음), "열린 질문 n개". 옛 `?s=closed` → `/results?f=`. 검색은 앱에 없어 아이콘 없음. `/t/[slug]` 는 그대로 |
| 결과 | `/results?f=mine|all|<카테고리>&sort=new|popular`. "내가 답한 n" = 안 본 새 결과 수(하단 메뉴 점과 같은 `unseenIds`·`myReadyIds`). 전체 결과는 최신 마감 40개 |
| 내 페이지 | `/me?tab=list|questions|taste` (내 리스트는 `&s=&sort=`). 점선 띠는 로그인이 없어 안내만(사용자 결정). 내 질문 = 빈 화면. 취향 요약 = `src/lib/taste.ts`(겹친 사람·나만·평균 순위는 최근 30개 답, 카테고리 막대는 모든 답) |
| 이벤트 | subnav_click{tab,chip}, subnav_sort{tab,sort}, result_tab_view.chip = mine·all·카테고리. vault_filter·vault_sort 삭제 |
| 테스트 | `tests/e2e/subnav.spec.ts`(읽기 전용 12개 × 2기기), `tests/unit/subnav.test.ts` |

## 1. 스키마 차이 보고 (작업 전, 2026-12-06)

| # | 인계 문서 | 기존 DB | 처리 |
|---|---|---|---|
| 1 | `items.norm_key` | `items.normalized`, 항목은 질문별(`question_id`) | 이름 유지(v1 코드 호환). `normalized` 를 norm_key 로 사용, pg_trgm GIN 인덱스 추가 |
| 2 | 병합 시 `items.merged_into` | `merge_items()` 가 항목 행 삭제 | `merged_into` 추가, 행을 지우지 않고 표시 |
| 3 | 표기 통일: `[]` 제거, 전각→반각 | NFC·trim·소문자·공백·`·-()` 제거만 | 추가. NFKC 는 안 씀(호환 자모 ㅅㅂ 가 바뀌어 금칙어 검사 어긋남) → FF01–FF5E 만 변환. TS·SQL·테스트 표 동시 수정 |
| 4 | `devices` | 없음 (쿠키 `pk_did` 만) | 신규. 기존 답변의 최신 닉네임으로 채움, created_at = 첫 답변 시각 |
| 5 | 닉네임 입력 없음, 자동 이름 | `answers.nickname` NOT NULL 2~12자, 등록 때 입력 | 컬럼은 스냅샷으로 유지. RPC 가 기기 이름(없으면 "픽커 1234") 사용 |
| 6 | `answers.item_count` | 없음 | 추가 + 이관 |
| 7 | questions: topic·series·qtype·is_sponsored·cover_url | 없음 (`category` enum 있음) | 추가. category 유지 |
| 8 | 신고 `device_age_ok`, 24시간 미만 기기 제외 | 없음. 기기당 1회는 PK 로 이미 보장 | 추가. 자동 숨김 = age_ok 신고 3건 |
| 9 | IP 해시 7일, 기기당 하루 30개 | 30일, IP 하루 20개만 | 7일, 기기 30개 보류 추가 |
| 10 | `search_items` 접두어 + 유사도 | 표시명 부분 일치만 | 별칭·유사도(pg_trgm) 로 재작성 |
| 11 | answer_items 인덱스 | 이미 있음 | 변경 없음 |
| 12 | `my_matches`, `merge_candidates`, topics, series | 없음 | 신규. 병합 승인 = 대시보드에서 status 를 `merged` 로 → 트리거가 병합 |

문서에 없지만 유지: `is_pending`(보류), `likes`, `banned_words`, `question_stats` 뷰.

## 2. 한 일

| 주차 항목 | 상태 | 위치 |
|---|---|---|
| DB 변경·이관·RPC | 완료 (PGlite 로 v1 시드 위에 적용·동작 확인) | `supabase/migrations/20261206*` |
| 표기 통일 개정 | 완료 | `src/lib/normalize.ts`, `normalize_item()`, 테스트 |
| variant 배정 (proxy·쿠키·devices·?v=·AB_MODE) | 완료 + 단위 테스트(50:50) | `src/proxy.ts`, `src/lib/variant.ts` |
| 공통 로직 (자동완성·유사 항목·겹침·결과·보관함·문구) | 완료 | `src/lib/screens.ts`, `src/hooks`, `src/lib/copy.ts` |
| A안 S1·S2(답변·결과)·S3·S4·S5·S6 | 완료 | `src/components/variant-a` |
| C안 컴포넌트 + S1·S2·S3·S4·S5·S6·답변 탭 | 완료 | `src/components/variant-c`, `src/styles/variant-c.css` |
| 공유 이미지 두 벌 + 결과 카드(S-03) | 완료 (C 카드 렌더 확인) | `/a/[id]/card`, `/q/[id]/result-card`, `src/lib/og-ticket.tsx` |
| GA4 이벤트 + variant 등 공통 값 | 완료 | `src/lib/analytics.ts`, `AnalyticsContext` |
| 정책 문구 (수집 항목·IP 7일·신고 규칙) | 완료 (시행일은 미정 그대로) | `src/app/(policy)` |
| E2E (A·C 흐름, 동작 줄이기, ?v= 고정) | 작성만 함, **아직 못 돌림** | `tests/e2e/flow.spec.ts` |

## 3. 확인 못 한 것 / 남은 일

- **실제 DB + 브라우저로 돌려 보지 못함.** 이 PC 는 BIOS 가상화(SVM)가 꺼져 있어 Docker 엔진이 못 뜬다. 대신 운영 프로젝트의 `beta` 스키마로 확인한다. 확인된 것: 타입 검사, 빌드, 단위 테스트, PGlite 에서 마이그레이션·RPC 동작, C 카드 이미지 렌더. Docker 를 켜고 `pnpm db:reset && pnpm dev` 후 `pnpm test:e2e` 로 확인해야 한다
- 링크 미리보기(OG)는 한 벌(A 스타일). 크롤러는 화면 배정 쿠키가 없어서 variant 별로 나눌 수 없다
- 출시 기준(handoff §7) 중 폰 3종 실기기 확인, Threads·카톡 미리보기, 자동완성 300ms 측정, 기존 질문 TOP 10 중복 0개 확인은 DB 연결 후
- 병합 검토는 Supabase 대시보드에서 `merge_candidates.status` 를 바꾸는 방식. 별도 관리 화면 없음
- 결과 60초 캐시는 페이지 `revalidate = 60` 으로 걸었지만 쿠키를 읽는 페이지라 실제로는 매 요청 렌더링. 부하가 문제면 결과 데이터만 `unstable_cache` 로 분리

## 4. 남은 결정 (사람)

1. ~~베타 DB~~ → **결정(2026-12-06)**: 운영 프로젝트 안 `beta` 스키마, 운영 질문·답변까지 복사. 절차는 `supabase/beta/README.md`. 앱은 `NEXT_PUBLIC_DB_SCHEMA=beta`
2. **베타 주소** (2026-12-06 설정): `https://pickorea-git-v2-ab-kingggopsl-9573s-projects.vercel.app` (v2-ab 브랜치 고정 주소).
   Vercel Preview 환경변수 중 `v2-ab` 브랜치 전용: `NEXT_PUBLIC_DB_SCHEMA=beta`, `NEXT_PUBLIC_AB_MODE=split`, `NEXT_PUBLIC_SITE_URL=위 주소`. Production 은 그대로.
   `beta` 스키마 연결 후 E2E 16개 통과(로컬 dev). **남은 일**: Vercel 미리보기 보호(Vercel Authentication) 때문에 외부인은 로그인 화면이 뜬다 → 보호 해제 또는 별도 도메인 결정 필요
3. 카드에 적는 주소: 지금은 `NEXT_PUBLIC_SITE_URL` 호스트 (www 제외)
