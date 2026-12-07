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

## 다시 복사 (운영 전환 직전 등)

`beta_refresh.sql` = 같은 트랜잭션 안에서 `drop schema beta cascade` 후 `beta_setup.sql` 전체. 운영 public 의 최신 질문·답변으로 beta 를 새로 만든다. beta 에만 있던 데이터는 사라진다. 실패하면 아무것도 바뀌지 않는다.
