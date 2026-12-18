# Pickorea

정답 없는 질문에 사람들이 리스트(항목 1~5개)를 적고, 남의 리스트를 구경하고, 많이 언급된 항목의 순위를 보는 모바일 웹 서비스. MVP(P0) 개발 중. 개발 계획은 `docs/dev-plan.md`.

**v2 개선판 (브랜치 `v2-ab`)**: 기준 문서는 `docs/pickorea-v2-local-handoff.md`, 진행 상황·결정은 `docs/v2-status.md`. 화면은 **1안** 하나로 가고, 기준은 인계 문서 **v2.3**(시안 캔버스 맨 아랫줄 "1안 수정 2차")이다. 2026-12-07부터 운영(www.fly.or.kr)이 v2이고 DB 는 `beta` 스키마다. 3안(C, 티켓·밀어서 발권) A/B 는 보류했고 그 상태는 태그 `v2-ab-c-hold` 에 있다. 아래 v1 설명 중 v2에서 바뀐 것은 `docs/v2-status.md` 가 우선한다.

**v3 그랜드오픈 (브랜치 `v3-open`)**: 결정·진행 상황·prod 전환 순서는 `docs/v3-status.md` 가 가장 우선한다. 12/20 운영 DB 전환 절차는 `docs/prod-cutover.md`.

## 개발

Next.js 16 (App Router, Turbopack) + React 19 + Tailwind v4 + Supabase. 패키지 매니저는 pnpm.

| 명령 | 하는 일 |
| --- | --- |
| `pnpm dev` | 개발 서버 (localhost:3000). `.env.local` 필요 (`.env.example` 참고) |
| `pnpm build` / `pnpm typecheck` | 빌드 / 타입 검사 |
| `pnpm test` | 단위 테스트 (Vitest). `DATABASE_URL` 을 주면 JS·DB 표기 통일 결과까지 비교 |
| `pnpm test:e2e` | Playwright E2E (시드 DB + dev 서버가 떠 있어야 함) |
| `pnpm db:start` / `db:reset` | 로컬 Supabase (Docker 필요) / 마이그레이션 + `supabase/seed_base.sql`(기초 데이터) 다시 적용. 가짜 데이터는 `pnpm db:seed-dev --run` |

**코드 구조**
- `src/app/`: 라우트. `/`(S1), `/q/[id]`(S2 답변, `?write=1` 이면 S3 시트), `/q/[id]/top`(S2 TOP), `/q/[id]/done`(S4), `/a/[id]`(S5), `/me`(S6), `/terms` `/privacy` `/rules`(S7). OG 이미지는 `opengraph-image.tsx`, 저장용 카드는 `/a/[id]/card`(1080×1350 PNG)
- `src/app/actions/`: Server Actions. 쓰기는 여기서만 한다
- `src/lib/data/queries.ts`: 모든 DB 읽기. `db()` = anon 키 + RLS, `adminDb()` = service_role (내 답·좋아요 등 device_id 기준 조회와 쓰기 RPC 전용, 서버에서만)
- `src/lib/device.ts`, `src/proxy.ts`: 기기 ID 쿠키 `pk_did` (httpOnly). Next 16 에서 middleware 는 `proxy.ts` 로 이름이 바뀌었다
- `src/styles/pickorea.css`: `design/` 의 토큰 + `bundle.css`(`pk-` 클래스)를 옮긴 것 (components 레이어). `globals.css` 가 같은 토큰을 Tailwind 테마로 연결
- `supabase/migrations/`: 스키마, 함수(표기 통일·집계·RPC), 보안(RLS·권한). `supabase/seed_base.sql`: 기초 데이터(dev·prod), `supabase/seed_fake.sql`: 가짜 데이터(dev 전용, `scripts/seed-dev.mjs` 로만)

**v2 구조**
- 데이터·규칙: `src/lib/screens.ts`(화면별 로더), `src/hooks/*`(작성·자동완성·공유·닉네임·첫 방문 안내), 문구는 `src/lib/copy.ts` 한 곳
- 화면: `src/components/screens/*`. 페이지는 로더 결과를 화면 컴포넌트에 넘기기만 한다
- 로더는 DB 왕복을 줄인다: 서로 기다릴 필요 없는 읽기는 `Promise.all` 한 번에. 서버 함수 지역은 Supabase(서울)와 같은 `icn1` (`vercel.json`)
- DB 스키마는 `NEXT_PUBLIC_DB_SCHEMA`(public | beta)로 고른다 (`supabase/beta/README.md`)
- 라우트 변경: 결과 탭 `/q/[id]/result`(옛 `/top` 은 영구 이동), 결과 카드 `/q/[id]/result-card`, 질문 모음(S8) `/c/[category|all]`·`/t/[topic slug]` (`?s=closed` = 결과 나옴 탭). `/a/[id]/card` 는 v2.3부터 취향 티켓 이미지
- v2.4 (`docs/v2-status.md` 0-3): 하단 메뉴 `Gnb`(탭 화면에만, 규칙 `src/lib/gnb.ts`), 질문하기 준비 중 `/ask`, 설정 `/me/settings`, 서비스 소개 `/about`(진입은 `?from=home_footer|help_sheet|settings`). 새 결과 빨간 점 = `/api/me/results` + 기기 저장소 `pk_results_seen`
- v2.4 소메뉴 (`docs/v2-status.md` 0-4): 둘러보기 `/c/[all|카테고리]?status=closed&sort=`, 코리아픽 `/pick?theme=`, 내 페이지 `/me?tab=list|questions|taste`. 칩은 `SubnavChips` 한 부품, 정렬·상태는 `SubnavLine`, query 규칙은 `src/lib/subnav.ts`
- 홈 v2.3 읽기(실시간 줄 `live_stats`, `today_answer_counts`, 키워드 `topic_trends`, 오늘의 질문 `questions.featured_on`)는 실패해도 홈이 뜨게 `queries.ts` 에서 기본값으로 넘긴다
- 운영 DB(beta) 변경은 `supabase/beta/build.mjs` 가 만드는 추가분 SQL(`beta_v23.sql` 등)을 SQL Editor 에서 실행한다. `beta_refresh.sql` 은 운영 데이터를 지우므로 쓰지 않는다
- 금지 문구는 `tests/unit/copy.test.ts` 가 화면 코드 전체에서 찾는다

**v3 하단 탭·코리아픽** (`docs/v3-status.md`)
- 하단 탭 4개(홈·둘러보기·코리아픽·내 페이지). 결과 탭은 둘러보기 › 결과 나옴으로 합쳤고 `/results` 는 옮겨 주기만 한다
- 코리아픽 `/pick` `/pick/[slug]`: 부품 `src/components/pick/*`, 읽기 `queries.ts` 의 `listPicks()` `getPick()`, 문구 규칙 `src/lib/picks.ts` (참여자 수는 `pick_type = data` 편에만)

**v3 로그인** (`docs/v3-status.md`)
- 화면 `/login` `/welcome` `/me/settings/withdraw`, 콜백 `/auth/callback`, 쓰기 `src/app/actions/auth.ts`, 규칙 `src/lib/auth/*`. 세션 클라이언트는 `src/lib/supabase/auth.ts`(서버 전용, httpOnly 쿠키)
- 내 답은 `queries.ts` 의 `ownedAnswers()` 로만 읽는다. 로그인한 사람 확인은 `getMember()`, 로그인 권유는 `canOfferLogin()`

**v3 관리자 화면** (`docs/v3-status.md`)
- `src/app/admin/*`, 부품 `src/components/admin/*`, 읽기 `src/lib/data/admin.ts`, 쓰기 `src/app/actions/admin.ts`, 규칙 `src/lib/admin/*`(CSV·시각·상태). 운영자만 보는 문구라 `copy.ts` 에 모으지 않는다
- 코리아픽 작성 `/admin/picks`: 규칙 `src/lib/admin/pick.ts`, 쓰기 `src/app/actions/adminPicks.ts`, 사진은 저장소 `picks`
- 신고 `/admin/reports`, 답변 항목 정리(병합) `/admin/merges`: 쓰기 `src/app/actions/adminModeration.ts`, DB 함수 `admin_report_queue` `admin_review_answer` `admin_merge_queue`
- 새 화면과 Server Action 은 맨 먼저 `requireAdmin()` 을 부르고, DB 는 `authClient()`(관리자 세션, RLS)로 읽고 쓴다

**용량·요청 줄이기**
- 사용자 화면의 링크는 `next/link` 가 아니라 `@/components/ui/Link` 를 쓴다 (보이는 것만으로 미리 읽지 않고, 닿을 때 읽는다)
- 웹 글꼴은 자주 쓰는 글자(`src/fonts/web/core-*`)만 먼저 받고 나머지는 화면에 있을 때만 받는다. 새로 자주 쓰는 글자는 `scripts/fonts/core-chars.txt` 에 더하고 `scripts/fonts/build.py` 실행. `src/fonts/Pretendard-*.woff2` 는 원본

**지킬 것**
- 쓰기 RPC(`submit_answer`, `toggle_like`, `report_answer`, `delete_answer`)는 service_role 전용이다. 브라우저에서 Supabase를 직접 부르지 않는다
- anon 은 `answers.device_id`, `ip_hash`, `item_aliases`, `likes`, `reports` 를 읽지 못한다. 컬럼을 추가하면 `..._security.sql` 의 컬럼 권한도 함께 고친다
- "혹시 ○○인가요?" 추천·병합 검토 기준은 DB `item_closeness()` (글자 유사도 + 한글 자모 편집 거리). 순위 표시 이름은 트리거가 가장 많이 쓰인 표기로 맞춘다
- 표기 통일 규칙을 바꾸면 `src/lib/normalize.ts` 와 DB `normalize_item()` 을 같이 고치고 `tests/unit/normalize.test.ts` 표에 사례를 추가한다
- OG·카드 이미지(satori)는 woff2 를 못 읽는다. `public/fonts/*.ttf` (Pretendard 한글 서브셋)를 쓴다

## 자료 위치

| 경로 | 내용 |
| --- | --- |
| `docs/spec.md` | **기획·디자인 결정사항 (단일 기준 문서)**. Part 1 기획(범위, 정책, 집계, 데이터·기술, 일정), Part 2 디자인(원칙, 토큰, 컴포넌트, 공유 이미지). 결정에 의문이 생기면 여기부터 본다 |
| `docs/merge-guide.md` | 항목 병합(merge_candidates)·표시 이름 고정(display_locked) 운영 기준 |
| `design/index.html` | 모든 화면 시안을 원래 크기로 한 페이지에 모아 보기 |
| `design/*.html` | 화면별 정적 시안 (아래 화면 목록) |
| `design/pk-tokens.css` | 토큰 CSS 변수(라이트 테마) + `@font-face` + 시안용 보조 클래스(`pk-icon-btn`, `pk-tab`, `pk-seg`) |
| `design/ds/pickorea/tokens.json` | 토큰 원본 (라이트·다크 값, 용도 설명). 다크 값은 여기에만 있다 |
| `design/ds/pickorea/components/bundle.css` | 컴포넌트 모양의 기준 (`pk-` 클래스) |
| `design/ds/pickorea/README.md` | 디자인 가이드 본문 (원칙, 말투, 카테고리, 접근성) |
| `design/ds/pickorea/fonts/` | Pretendard woff2 (400, 600, 700, 800) |

- 시안 HTML은 고정 폭(390px) 목업이고 인라인 스타일이 많다. 구조·문구·수치의 참고용이며, 앱에 그대로 복사하지 말고 토큰과 컴포넌트로 다시 만든다.
- 시안의 데이터(질문, 닉네임, 답변 수)는 모두 예시값이다.
- 원본 디자인은 claude.ai 아티팩트 "Pickorea MVP 디자인", 디자인 시스템은 "Pickorea 디자인 가이드"(https://claude.ai/artifact/EkBo8G2FaEhAhTr1kTzP7S)에 있다. `design/`은 그 사본이다.

## 화면 목록

MVP 화면은 7개(S1~S7)다. 시안은 S1~S5와 공유 이미지 2종만 있다.

| ID | 화면 | 시안 파일 | 핵심 |
| --- | --- | --- | --- |
| S1 | 홈 · 질문 피드 | `design/Main.html` | 헤더(워드마크 + 내 기록), 오늘의 질문(카테고리 색 feature 카드), 진행 중 질문 2열 벽돌 피드, 정책 링크 푸터 |
| S2 | 질문 상세 · 답변 탭 | `design/S2-Answers.html` | 질문 헤더, [답변 n] [TOP] 탭, 최신순·공감순, 답 카드 목록, 하단 고정 [나도 적기] |
| S2 | 질문 상세 · TOP 탭 | `design/S2-Top.html` | 언급 순위(1~3위 큰 숫자, 막대, 내 항목만 레드), 집계 기준 문구. 답한 뒤라 하단 버튼이 [내 답 보기] |
| S3 | 답 작성 (바텀시트) | `design/S3-Compose.html` | 항목 3칸 → [추가]로 최대 5칸, 자동완성(언급 수 + "그대로 쓰기"), 한마디(선택), 닉네임, [등록하기] |
| S4 | 등록 완료 | `design/S4-Done.html` | "등록됐어요", 리스트 카드 미리보기, 내 항목별 순위("n명과 같아요" / "처음"), [카드 저장] [링크 복사] [Threads에 공유] |
| S5 | 답 상세 (공유 링크 착지) | `design/S5-AnswerDetail.html` | 한 사람의 답 카드 + 이 질문 TOP 3 + [전체 답 보기] [나도 적기] |
| S6 | 내 기록 | 시안 없음 | 이 기기에서 쓴 답 목록, 수정·삭제 |
| S7 | 정책 | 시안 없음 | 이용약관, 개인정보처리방침, 운영 원칙 |
| — | 리스트 카드 1080×1350 | `design/ShareCard.html` | 저장용 이미지 (html-to-image) |
| — | 링크 미리보기 OG 1200×630 | `design/OG.html` | 답 링크 = 질문 + 내 항목 3개(기본), 질문 링크 = 질문 + TOP 3(`?variant=question`) (@vercel/og) |

흐름: 들어오는 길 3가지(홈 / 질문 링크 / 답 링크) → S3 답 작성 → S4에서 공유 → 친구 유입.
빈 화면·로딩·오류 상태 시안은 아직 없다.

## 디자인 규칙

**원칙**: 한 카드 = 한 생각 / 뼈대는 흑백, 색은 카테고리 5개 + 브랜드 레드 1개만 / 숫자가 주인공(크고 굵게) / 장식은 카테고리 도형 하나(사진·일러스트·이모지 없음) / 카드는 1px 선으로 나누고 그림자는 떠 있는 것에만.

**값을 직접 쓰지 않는다.** 색·간격·모서리·그림자는 토큰 변수(`var(--ink)`, `var(--space-4)`, `var(--radius-lg)`)로만 쓴다. 앱(Next.js + Tailwind)에서는 토큰을 Tailwind 테마로 옮겨 같은 이름으로 쓴다.

### 색 (라이트 / 다크)

| 토큰 | 라이트 | 다크 | 용도 |
| --- | --- | --- | --- |
| `paper` | #F6F4EF | #121212 | 페이지 배경 (순백 아님) |
| `card` | #FFFFFF | #1C1C1E | 기본 카드, 시트 |
| `card-sunken` | #F1EEE7 | #26262A | 입력칸, 순위 막대 트랙 |
| `line` | #E5E1D8 | #2E2E32 | 1px 테두리·구분선 |
| `ink` | #1A1A1A | #F2F2F2 | 본문 글자, primary 버튼 채움 |
| `ink-muted` | #5E5A53 | #A3A3A8 | 보조 글자 |
| `ink-faint` | #A8A398 | #5C5C62 | placeholder, 비활성 아이콘만 (본문 금지) |
| `on-ink` | #FFFFFF | #121212 | ink 채움 위 글자 |
| `pick` | #FF4B3E | #FF6155 | 브랜드 레드 (점·테두리·막대) |
| `pick-text` | #C8281C | #FF7A70 | 레드 글자 ('내 답', 오류 문구) |
| `pick-soft` | #FFE4E1 | #3A1E1C | '내 답' 칩, TOP의 내 항목 줄 |
| `focus` | #3D6BF2 | #6E95FF | 키보드 포커스 링 |

- **레드는 "내 것"에만**: 워드마크 점, 내 답 카드 2px 테두리, TOP의 내 항목. 한 화면에 레드는 한 곳. 버튼은 레드가 아니라 `ink`로 채운다. 레드 글자는 `pick-text`.
- 모든 글자 조합은 두 테마에서 4.5:1 이상. 다크 모드는 토큰만 준비됐고 MVP에서 켤지는 미정.

### 카테고리 (색·도형 확정, 이름 가안)

부모 요소에 `pk-cat-<id>` 클래스를 주면 `--cat-soft`(카드 바탕)와 `--cat`(도형·칩 아이콘 색)이 정해진다.

| id | 이름 | `*-soft` 바탕 (라이트/다크) | 도형 색 (라이트/다크) | 도형 | SVG (viewBox 0 0 100 100) |
| --- | --- | --- | --- | --- | --- |
| `memory` | 추억과 취향 | #CFE7FF / #1B2F45 | #3D6BF2 / #6E95FF | 아치 | `<path d="M0 100V50A50 50 0 0 1 100 50V100Z"/>` |
| `food` | 먹고 마시는 일상 | #FFE0CC / #43281A | #F56B1F / #FF8A4C | 꽃(네 잎) | `<circle cx="30" cy="30" r="27"/>` ×4 (30/70 조합) |
| `daily` | 공감과 일상 | #C9F0E3 / #15372D | #10A57A / #3FD3A5 | 원 | `<circle cx="50" cy="50" r="50"/>` |
| `shop` | 소비와 브랜드 | #FFF0B3 / #3D3416 | #E3A600 / #FFC933 | 사다리꼴 | `<path d="M24 6H76L100 94H0Z"/>` |
| `hobby` | 취미와 라이프스타일 | #E2DAFF / #2A2449 | #6E56F5 / #9C8AFF | 마름모 | `<rect x="16" y="16" width="68" height="68" rx="10" transform="rotate(45 50 50)"/>` |

- 카드 바탕 위 글자는 항상 `ink` / `ink-muted`. 도형 색은 장식이라 글자에 쓰지 않는다.
- 카테고리는 색만으로 구분하지 않는다: 칩에 이름이 늘 함께 있고 도형도 다르다.
- 색 카드(카테고리 바탕)는 화면에 1~2장만. 홈에서는 오늘의 질문 한 장.

### 글꼴

**Pretendard** 한 가지. 폴백 `"Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`. 숫자는 `font-variant-numeric: tabular-nums`, 한글은 `word-break: keep-all`. 굵기 500은 SemiBold 파일을 쓴다(`pk-tokens.css`의 `@font-face` 참고).

| 스타일 | 크기/행간 | 굵기 | 자간 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `display-xl` | 56/56 | 800 | -0.03em | 화면당 하나뿐인 큰 숫자 (오늘의 질문 답변 수) |
| `display` | 40/44 | 800 | -0.02em | 카드 구석 답변 수, 1~3위 숫자 |
| `title-lg` | 24/32 | 700 | -0.01em | 오늘의 질문, 질문 상세 제목, 리스트 카드 |
| `title` | 18/26 | 700 | | 일반 질문 카드, 섹션 제목 |
| `body-lg` | 17/26 | 500 | | 답 카드 항목, 입력칸 |
| `body` | 15/22 | 400 | | 한마디, 설명 |
| `label` | 15/20 | 600 | | 버튼, 탭 |
| `caption` | 13/18 | 500 | | 메타 줄, 닉네임, 언급 수 |
| `micro` | 11/14 | 600 | 0.02em | 칩만 |

### 간격·모서리·그림자

| 간격 | 값 | 용도 |
| --- | --- | --- |
| `space-1` | 4px | 아이콘–글자 |
| `space-2` | 8px | 칩 안 여백, 답 카드 항목 간격 |
| `space-3` | 12px | 카드 사이 |
| `space-4` | 16px | 모바일 좌우 여백 |
| `space-5` | 20px | 카드 안 여백 |
| `space-6` | 24px | 오늘의 질문 카드 안 여백, 섹션 사이 |
| `space-8` | 32px | 블록 사이 |
| `space-10` | 40px | 화면 위–첫 블록 |

| 모서리 | 값 | 용도 |
| --- | --- | --- |
| `radius-sm` | 8px | 순위 막대 |
| `radius-md` | 12px | 입력칸, 자동완성 메뉴 |
| `radius-lg` | 20px | **모든 카드** |
| `radius-xl` | 28px | 바텀시트 윗모서리, 공유 카드 |
| `radius-pill` | 999px | 버튼, 칩 |

그림자는 두 개만: `shadow-sheet` `0 -8px 32px rgba(26,26,26,.12)`(바텀시트), `shadow-menu` `0 8px 24px rgba(26,26,26,.10)`(자동완성·토스트). 다크 값은 `tokens.json`.

### 레이아웃

- 모바일 우선 360~430px, 좌우 16px, 카드 사이 12px.
- 홈: 2열 벽돌(masonry) 피드, 데스크톱 3열·최대 960px. 카드 길이를 섞고, 카드 사이에 구분선·헤더 없음.
- 나머지 화면: 1열, PC에서는 폭 480px 가운데 정렬.
- 질문 상세의 [나도 적기]는 하단 고정 (좌우 16px, 아래 16px + 안전 영역).

### 컴포넌트 (`bundle.css` 기준)

| 컴포넌트 | 클래스 | 핵심 규칙 |
| --- | --- | --- |
| QuestionCard | `pk-qcard`, `-feature`, `-closed`, `pk-tall` | 왼쪽 위 칩, 오른쪽 위 답변 수(display), 질문, 상위 항목 미리보기 2~3개(01 02 03), 메타 줄, 오른쪽 아래 잘린 도형. 오늘의 질문만 색 바탕·숫자 56px. 마감은 제목·숫자 muted |
| AnswerCard | `pk-acard`, `-mine` | 아바타(닉네임 첫 글자) + 닉네임, 항목은 **번호 없이 카테고리 색 점**, 한마디, ♥·시간····. 내 답은 2px 레드 테두리 + '내 답' 칩, 피드 맨 위 고정 |
| RankList | `pk-rank`, `pk-rank-row.is-top/.is-mine` | 순위·항목명·언급 수·막대(1위 대비, `ink` 한 색). 1~3위 숫자 40px. 내 항목만 레드. 맨 아래 집계 기준 문구 필수. 답변 10개 미만이면 "아직 모으는 중" |
| ShareCard | `pk-share` | 4:5. 카테고리 색 바탕 + 도형 + 질문 + 내 항목 + 닉네임 + 워드마크. **번호는 여기에만** |
| ItemInput | `pk-field`, `pk-input`, `pk-suggest` | 높이 52px, 17px. 2글자부터 자동완성 최대 5개 + 언급 수, 마지막 줄 "'입력값' 그대로 쓰기". 오류는 레드 테두리 + 한 줄 안내 |
| Button | `pk-btn-primary/-outline/-ghost`, `-sm`, `-block` | primary는 ink 채움, 화면당 1개. 높이 48px(작게 36px), pill |
| Chip | `pk-chip`, `-mine`, `-sponsor`, `-quiet`, `-on-soft` | 카테고리(도형 12px + 이름), 내 답(레드), 협찬(ink), 참여함·마감(회색). 카드당 최대 2개 |
| Wordmark | `pk-wordmark` | 소문자 `pickorea` + 레드 점, 800, 자간 -0.04em, 최소 16px (임시) |

### 아이콘·접근성

- 아이콘: 24px 격자, 선 1.75, 둥근 끝. 채운 아이콘은 ♥ 켜짐 상태만. 하트·공유·더보기·닫기·추가·검색·뒤로. 아이콘 세트(Lucide 등)는 미정.
- 터치 영역 44×44px 이상, 버튼 48px. 포커스는 `focus` 2px 링, 2px 띄움.
- 순위·카테고리·내 항목은 색 말고도 숫자·이름·칩으로 함께 표시.

### 말투

- 짧은 해요체: "등록됐어요", "아직 모으는 중이에요". 질문은 명사형 + 물음표.
- 숫자는 단위와 함께: "답변 1,248개", "128명이 적었어요".
- 쓰지 않음: 느낌표 연발, "대박·역대급", 문구 속 이모지, "전국민 1위"처럼 집계 범위를 넘는 표현.

## 개발 시 꼭 지킬 기획 규칙 (자세한 내용은 `docs/spec.md`)

- 스택: Next.js(App Router) + Tailwind, Supabase(Postgres, RLS, RPC), Vercel. 이미지: @vercel/og, html-to-image. 분석: GA4 + Vercel Analytics.
- 브라우저는 DB에 직접 쓰지 않는다. 쓰기는 RPC만(답변 등록은 RPC 하나에서 정리·연결·저장). 읽기는 RLS로 공개 질문·숨기지 않은 답변만.
- 테이블 7개: questions, answers, answer_items, items, item_aliases, likes, reports + 집계 뷰 item_mentions.
- 답변: 기기당 질문당 1개, 항목 1~5개(순서 의미 없음), 항목 40자, 한마디 60자, 닉네임 2~12자(중복 허용). 로그인 없음, 기기 ID 사용.
- 집계: 언급 수 = 그 항목이 들어간 답변 수(한 답변 안 중복은 1회). 비율 = 언급 수 ÷ 전체 답변 수. 동률이면 먼저 언급된 항목이 위. TOP은 답변 10개부터, 언급 2회 이상만. 숨긴 답변은 제외. 1·2·3위 점수 방식은 쓰지 않는다.
- 모든 순위·카드에 "Pickorea 참여자 답변 집계 · 답변 n개 · 기준일" 표기.
- 표기 통일: 정리값(앞뒤 공백 제거, 영문 소문자, 공백·특수문자 제거) → 별칭 표에 있으면 연결, 없으면 새 항목. 답 카드에는 원문, TOP에는 항목 표시명.
- 안전: 금칙어(욕설·비하, 전화번호·이메일·URL 패턴), 신고 3건이면 자동 숨김. IP는 해시만 저장(30일 후 삭제).
- MVP에서 하지 않음: 회원가입, 팔로우·DM, 광고·결제, 사용자 질문 등록, 네이티브 앱, LLM.
