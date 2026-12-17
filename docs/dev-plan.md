# Pickorea MVP 개발 계획

## Context

기획(`docs/spec.md`)과 디자인 시안(`design/`)이 확정됐고, 앱 코드는 아직 없다. 이 계획은 spec의 "개발 7일" 일정을 실제 작업 단위로 바꾼 것이다: 무엇으로 만들지(스택), 어디에 둘지(폴더), 어떤 순서로 만들지(화면별 순서). 목표는 S1~S7 흐름이 폰 3종(iOS Safari, Android Chrome, Threads 인앱)에서 오류 없이 동작하는 MVP를 Vercel에 배포하는 것이다.

## 1. 기술 스택

spec에서 확정된 것(Next.js App Router + Tailwind, Supabase, Vercel, @vercel/og, html-to-image, Pretendard, GA4 + Vercel Analytics)을 그대로 따르고, 빈칸만 채운다.

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 언어·런타임 | TypeScript, Node 20, pnpm | |
| 프레임워크 | Next.js 15 (App Router, Server Components, Server Actions) | 읽기는 서버 컴포넌트, 쓰기는 Server Action → RPC |
| 스타일 | Tailwind CSS v4 (`@theme`) | CSS 변수 기반이라 `design/pk-tokens.css`의 토큰을 이름 그대로 옮길 수 있다 (`bg-paper`, `text-ink-muted`, `rounded-lg`=20px) |
| DB·API | Supabase (Postgres, RLS, RPC), `@supabase/ssr` + `supabase-js` | |
| DB 마이그레이션 | Supabase CLI (`supabase/migrations/*.sql`) | 스키마를 저장소에서 관리. Windows라 로컬 Docker 대신 **클라우드 dev 프로젝트 + 운영 프로젝트** 두 개로 운영 |
| 검증 | zod | Server Action 입력, 폼 오류 메시지 공용 |
| 아이콘 | 인라인 SVG 컴포넌트 7개 | 필요한 아이콘이 7개뿐이고 시안에 path가 이미 있음 (spec 미정 항목 → 외부 세트 안 쓰는 쪽 추천) |
| OG 이미지 | `next/og` (`ImageResponse`, = @vercel/og) + `opengraph-image.tsx` 파일 규칙 | |
| 카드 저장 | html-to-image | spec 확정. iOS Safari에서 폰트 누락 시 대안: OG와 같은 `ImageResponse`로 1080×1350 PNG를 서버에서 생성 |
| 분석 | `@next/third-parties/google` (GA4), `@vercel/analytics` | |
| 테스트 | Vitest(표기 통일·검증 로직), Playwright(모바일 뷰포트 E2E) | |

**주의할 점**
- `ImageResponse`(satori)는 **woff2를 읽지 못한다.** OG·카드용으로 Pretendard **OTF/TTF 또는 woff** 파일을 따로 둔다(용량 때문에 KS X 1001 서브셋 권장). 화면용은 `design/ds/pickorea/fonts/*.woff2`를 `next/font/local`로 그대로 쓴다.
- **RPC는 브라우저에서 직접 부르지 않는다.** `submit_answer` 같은 쓰기 RPC는 `service_role`만 실행할 수 있게 하고(`revoke execute ... from anon`), Server Action이 서버에서 호출한다. 기기 ID는 httpOnly 쿠키에서, IP 해시는 서버 헤더에서 만들어 넘긴다. 이렇게 해야 남의 기기 ID로 답을 고치는 일을 막을 수 있다. 읽기는 anon 키 + RLS.

## 2. 폴더 구조

기존 `design/`, `docs/`, `CLAUDE.md`는 그대로 두고 저장소 루트에 Next 앱을 만든다.

```
pickorea/
├─ CLAUDE.md  docs/  design/            # 기존 (시안·기준 문서)
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx                     # 폰트, GA4, 480px 가운데 정렬 셸
│  │  ├─ page.tsx                       # S1 홈
│  │  ├─ q/[id]/
│  │  │  ├─ layout.tsx                  # 질문 헤더 + [답변][TOP] 탭 + 하단 고정 버튼
│  │  │  ├─ page.tsx                    # S2 답변 탭  (?write=1 이면 S3 시트 열림)
│  │  │  ├─ top/page.tsx                # S2 TOP 탭
│  │  │  ├─ done/page.tsx               # S4 등록 완료
│  │  │  └─ opengraph-image.tsx         # 질문 링크 OG (질문 + TOP 3)
│  │  ├─ a/[id]/
│  │  │  ├─ page.tsx                    # S5 답 상세 (공유 링크 착지)
│  │  │  └─ opengraph-image.tsx         # 답 링크 OG (질문 + 내 항목 3개)
│  │  ├─ me/page.tsx                    # S6 내 기록
│  │  ├─ (policy)/terms|privacy|rules/page.tsx   # S7 정책 3종 (MDX 또는 정적)
│  │  └─ actions/                       # Server Actions: answer.ts, like.ts, report.ts
│  ├─ components/
│  │  ├─ ui/          Button, Chip, Wordmark, IconButton, Icon, CategoryShape, Tabs, Segmented, Sheet, Toast
│  │  ├─ question/    QuestionCard, HomeFeed
│  │  ├─ answer/      AnswerCard, ComposeSheet, ItemInput(+Autocomplete), LikeButton, MoreMenu
│  │  ├─ rank/        RankList, MyItemRanks (S4)
│  │  └─ share/       ShareCard, ShareActions, OgTemplate
│  ├─ lib/
│  │  ├─ supabase/    server.ts (anon, RLS 읽기), admin.ts (service_role, RPC 쓰기 — 서버 전용)
│  │  ├─ device.ts    기기 ID 쿠키 발급·읽기
│  │  ├─ categories.ts 카테고리 5개: id·이름·도형 SVG (CLAUDE.md 표 그대로)
│  │  ├─ normalize.ts 표기 통일 정리값 (DB 함수와 같은 규칙, 테스트로 일치 확인)
│  │  ├─ validation.ts zod 스키마 (항목 1~5·40자, 한마디 60자, 닉네임 2~12자)
│  │  ├─ format.ts    숫자·시간("2시간 전")·집계 기준 문구
│  │  └─ analytics.ts GA4 이벤트 9개 래퍼
│  ├─ middleware.ts   기기 ID 쿠키 없으면 발급
│  └─ styles/globals.css  Tailwind @theme ← pk-tokens.css 토큰
├─ public/fonts/      Pretendard OTF/TTF 서브셋 (OG·카드용)
├─ supabase/
│  ├─ migrations/     0001_schema.sql, 0002_rls.sql, 0003_rpc.sql, 0004_views.sql
│  └─ seed_base.sql   기초 데이터 (가짜 데이터는 seed_fake.sql, dev 전용)
└─ tests/             unit/ (vitest), e2e/ (playwright)
```

**라우팅 결정**
- S3 답 작성은 별도 페이지가 아니라 S2 위에 뜨는 바텀시트. `?write=1`로 열려서 S1의 [나도 적기], S5의 [나도 적기]가 바로 시트를 연 상태로 들어올 수 있다.
- 탭은 `/q/[id]`와 `/q/[id]/top` 두 경로로 나눈다 (TOP 링크 공유, `top_tab_view` 이벤트 측정이 쉬움).

## 3. 데이터 설계 요약 (`supabase/migrations`)

- 테이블 7개: `questions`(category, title, hint, opens_at, closes_at, status), `answers`(question_id, device_id, nickname, note, ip_hash, hidden, pending, unique(question_id, device_id)), `answer_items`(answer_id, item_id, raw_text, position), `items`(question_id, display_name, normalized, first_mentioned_at), `item_aliases`(question_id, normalized → item_id), `likes`(answer_id, device_id, unique), `reports`(answer_id, device_id, reason, unique)
- 뷰 `item_mentions`: 숨김·보류 아닌 답변 기준 `count(distinct answer_id)`, 비율, 동률은 `first_mentioned_at` 오름차순. MVP 규모에서는 일반 뷰 + 인덱스로 충분
- RPC (service_role 전용):
  - `submit_answer(question_id, device_id, ip_hash, nickname, items[], note)`: 질문 열림 확인 → 길이·금칙어 검사 → 정리값으로 별칭 연결 또는 새 항목 → 같은 답 안 중복 제거 → 있으면 수정, 없으면 생성 → IP 해시 하루 20개 초과 시 보류 → 내 항목별 순위·언급 수 반환 (S4가 그대로 사용)
  - `delete_answer`, `toggle_like`, `report_answer`(3건이면 hidden=true)
- 읽기 RPC/쿼리 (anon): `search_items(question_id, q)` 자동완성(2글자부터, 언급 수 순 5개), 피드·답변 목록·TOP 20
- 금칙어: `banned_words` 테이블 대신 MVP는 SQL 함수 안 정규식 + 단어 배열로 시작 (전화번호·이메일·URL 패턴 포함)

## 4. 화면별 구현 순서

spec의 7일 일정을 따르되, **공용 컴포넌트를 먼저 만들고 → 읽기 화면 → 쓰기 흐름 → 공유 → 안전·부가** 순으로 간다. 각 단계 끝에 Vercel 프리뷰로 폰에서 확인한다.

| 순서 | 내용 | 화면 | 끝났다는 기준 |
| --- | --- | --- | --- |
| **0. 기반** (1일차) | Next·Tailwind·Supabase 프로젝트, 토큰 → `@theme`, Pretendard, 마이그레이션 0001~0002 + 시드, Vercel 연결. 공용 UI: Button, Chip, Wordmark, Icon, CategoryShape | — | 프리뷰 URL에서 토큰·폰트가 시안과 같게 보임 |
| **1. 홈** (2일차) | QuestionCard(feature/일반/tall/마감), HomeFeed 2열 벽돌, 정책 링크 푸터 | **S1** | `design/Main.html`과 나란히 비교해 차이 없음 |
| **2. 질문 상세 답변 탭** (2일차) | 질문 헤더·탭 레이아웃, AnswerCard(점 목록, 내 답 고정·레드 테두리), 최신순·공감순, 하단 고정 버튼 | **S2 답변** | 시드 답변이 정렬별로 나옴 |
| **3. 답 작성** (3일차) | 기기 ID 미들웨어, ComposeSheet, ItemInput 3→5칸, 자동완성, 닉네임 1회, `submit_answer` RPC + Server Action, 같은 기기 수정 | **S3** | 답 등록·수정 가능, 표기 통일 테스트 통과 |
| **4. TOP·등록 완료** (4일차) | `item_mentions` 뷰, RankList(1~3위 크게, 내 항목 레드, 10개 미만 "아직 모으는 중", 집계 기준 문구), MyItemRanks | **S2 TOP, S4** | 등록 직후 S4에 내 항목 순위가 맞게 나옴 |
| **5. 공유** (5일차) | ShareCard + html-to-image 저장, 링크 복사, Threads 공유 인텐트, OG 이미지 2종 | **S5, 카드, OG** | 카톡·Threads 링크 미리보기 정상, 카드 한글 안 깨짐 |
| **6. 안전·부가** (6일차) | 공감, 신고(3건 숨김), 금칙어, 내 기록 목록·삭제, 정책 3페이지 | **S6, S7** | 신고 3번이면 답이 사라지고 TOP에서 빠짐 |
| **7. 마무리** (7일차) | GA4 이벤트 9개, 빈·로딩·오류 상태, 폰 3종 테스트, 버그 수정 | 전체 | spec의 출시 기준 5개 충족 |

## 5. 시작 전에 정해야 할 것 (진행은 아래 기본값으로)

| 항목 | 기본값 (정하지 않으면 이대로) |
| --- | --- |
| TOP 탭 하단 버튼 | 답하기 전 [나도 적기], 답한 뒤 [내 답 보기] (시안 S2-Top은 답한 뒤 상태) |
| 남의 답 공개 시점 | 들어오자마자 (spec 가안) |
| 항목 수 상한 | 5개 고정 (질문별 상한은 `questions.max_items` 컬럼만 미리 두고 5로 고정) |
| 다크 모드 | MVP에서 끔 (토큰만 `@theme`에 함께 정의) |
| 빈·로딩·오류 상태 시안 | 시안 없이 디자인 규칙(말투, ink-muted 문구, 카드 스켈레톤)으로 7일차에 구현 |
| 도메인·Supabase·Vercel 계정 | 사용자가 준비. 0단계 전에 필요 |

## 6. 검증

- **단위**: `normalize.ts`와 DB 정리값 함수가 같은 결과를 내는지 Vitest로 같은 입력 표를 돌린다. zod 검증 경계값(0개·6개 항목, 41자, 닉네임 1자·13자).
- **DB**: dev 프로젝트에서 SQL로 RLS 확인 — anon 키로 `answers` insert가 거부되고, 숨긴 답변이 select·`item_mentions`에서 빠지는지.
- **E2E**: Playwright 모바일 뷰포트(iPhone 14, Pixel 7)로 S1 → S2 → S3 등록 → S4 → 링크로 S5 → S3 수정 흐름.
- **시각 비교**: 각 화면을 390px로 띄워 `design/index.html`의 해당 시안과 나란히 비교.
- **출시 기준**(spec): 폰 3종 흐름 오류 없음, Threads·카톡 미리보기 정상(공유 디버거로 확인), 카드 한글 정상, 질문별 시드 답변 10개 이상, 약관·처리방침 게시.
