# v2 베타 스키마 (운영 프로젝트 안의 `beta`)

무료 플랜이라 프로젝트를 더 만들 수 없어서, 운영 pickorea 프로젝트 안에 `beta` 스키마를 따로 두고 v2 베타를 돌린다.
운영 v1 이 쓰는 `public` 은 바꾸지 않는다 (만들 때 데이터를 읽어서 복사만 함).

## 만들기 (한 번)

1. `node supabase/beta/build.mjs` → `beta_setup.sql` 생성 (마이그레이션을 바꾸면 다시 생성)
2. Supabase 대시보드 → **SQL Editor** → New query → `beta_setup.sql` 전체를 붙여 넣고 **Run**
   - 운영 질문·답변·항목·공감·신고·금칙어를 복사한 뒤 v2 이관(표기 통일 재적용·자동 병합·devices 채우기)을 돌린다
3. **Integrations → Data API → Settings → Exposed schemas** 에서 `beta` 체크 → **Save**
   (스키마가 생긴 뒤에야 목록에 나온다)
4. 앱 환경변수 `NEXT_PUBLIC_DB_SCHEMA=beta`
   - 이 PC: `.env.local`
   - Vercel: Preview 환경 (v2-ab 미리보기 주소). Production 에는 넣지 않는다

## 주의

- `supabase db push` 를 쓰지 않는다. v2-ab 의 public 용 v2 마이그레이션까지 운영에 적용된다
- 다시 만들기: SQL Editor 에서 `drop schema beta cascade;` 후 2번부터. 베타에 쌓인 답변은 사라진다
- 복사 시점 이후 운영에 들어온 답변은 베타에 없다 (베타·운영 데이터는 따로 쌓인다)
- 베타가 끝나면: 고른 안을 main 에 합치고 public 용 마이그레이션을 정식 적용 → `drop schema beta cascade;` + Exposed schemas 에서 beta 해제

## 운영 중 변경 (2026-12-07부터 beta = 운영 DB)

마이그레이션을 추가하면 `build.mjs` 에 추가분 파일을 만들게 하고, 그 파일만 SQL Editor 에서 실행한다 (추가만, 기존 데이터 유지).

- v2.3: `beta_v23.sql` (featured_on, question_topics + 초기 주제 태그, 실시간·오늘·키워드 함수)
- 표기 가이드: `beta_similar.sql` (한글 오타 추천, 표시 이름 = 가장 많이 쓰인 표기). 표시 이름 고정은 beta.items 의 `display_locked` 를 true 로
- 오늘의 질문 지정: Table Editor → beta.questions → `featured_on` 에 날짜(한국 날짜) 입력
- 주제 태그: beta.topics 에 주제, beta.question_topics 에 (question_id, topic_id). 질문당 1~3개

## 다시 복사 (운영 전환 직전 등) — 지금은 쓰지 않는다

**주의: beta 가 운영 DB 가 된 뒤로 `beta_refresh.sql` 을 실행하면 운영 v2 답변이 모두 사라진다.**


`beta_refresh.sql` = 같은 트랜잭션 안에서 `drop schema beta cascade` 후 `beta_setup.sql` 전체. 운영 public 의 최신 질문·답변으로 beta 를 새로 만든다. beta 에만 있던 데이터는 사라진다. 실패하면 아무것도 바뀌지 않는다.

## v3 (2026-12-17부터 beta = dev DB)

- `beta_v3.sql`: 2026-12-17 적용함. 다시 실행하지 않는다 (실행해도 오류로 멈추고 바뀌지 않음)
- `beta_seed_base.sql`: 주제 33개·금칙어. 여러 번 실행해도 됨. dev 에는 2026-12-17 에 주제만 넣음
- prod(`pickorea-prod`)는 이 폴더가 아니라 `supabase/migrations/` + `supabase/seed_base.sql` 을 쓴다 (`docs/v3-status.md`)
