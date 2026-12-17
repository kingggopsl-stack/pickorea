-- v3 그랜드오픈: 회원(profiles)·관리자·에디터 픽·코리아픽·질문 상태·기기 연결.
-- 기준: docs/handoff/pickorea-v2-local-handoff.md V3-3 ~ V3-7, docs/handoff/pickorea-v3-결정사항.md
--
-- · 기존 행을 지우지 않는다. 지금 배포된 v2 코드의 조회·RPC 이름·인자·반환 열은 그대로다.
-- · 집계에 세는 답 = source 'user' + 숨김·보류 아님 + superseded_at 없음 (아래에서 모두 같은 조건을 쓴다).
-- · 관리자 쓰기는 로그인한 관리자의 세션으로 한다(RLS is_admin()). 화면·서버·DB 세 곳에서 확인한다.
--   누가 관리자인지(ADMIN_EMAILS)는 서버가 구글 로그인 뒤 profiles.is_admin 에 적는다. 회원은 이 값을 못 바꾼다.

-- ═══ 1. 회원 ═════════════════════════════════════════════

create table public.profiles (
  user_id             uuid primary key references auth.users on delete cascade,
  nickname            text not null check (char_length(nickname) between 2 and 12),
  age_band            text check (age_band in ('14_19', '20s', '30s', '40s', '50s', '60p')),
  gender              text check (gender in ('male', 'female', 'none')),
  consent_demo        boolean not null default false,  -- 연령대·성별을 통계에 써도 되는지
  consent_marketing   boolean not null default false,
  is_over_14          boolean not null check (is_over_14),  -- 14세 미만은 가입 행을 만들지 않는다
  is_admin            boolean not null default false,
  terms_agreed_at     timestamptz not null default now(),
  marketing_agreed_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin from profiles p where p.user_id = auth.uid()), false)
$$;

create or replace function public.assert_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

alter table public.devices
  add column user_id uuid references auth.users on delete set null;
create index devices_user_idx on public.devices (user_id) where user_id is not null;

-- ═══ 2. 답변: 회원·에디터·중복 정리 ═══════════════════════

alter table public.answers
  add column user_id       uuid references auth.users on delete set null,  -- 공개 금지
  add column source        text not null default 'user' check (source in ('user', 'editor')),
  add column superseded_at timestamptz,  -- 기기 연결 때 같은 질문의 더 최근 답이 있어 내려간 답 (신고 숨김과 구분)
  alter column device_id drop not null,
  add constraint answers_device_required check (source = 'editor' or device_id is not null);

-- 기기당 질문당 1개: 내려간 답은 빼고 센다
alter table public.answers drop constraint answers_question_id_device_id_key;
create unique index answers_question_device_key on public.answers (question_id, device_id)
  where source = 'user' and superseded_at is null;
-- 회원당 질문당 1개, 에디터 픽은 관리자당 질문당 1개 (항목 1~5개)
create unique index answers_question_user_key on public.answers (question_id, user_id, source)
  where user_id is not null and superseded_at is null;
create index answers_user_idx on public.answers (user_id, created_at desc) where user_id is not null;

-- security_invoker 뷰가 이 두 컬럼을 보므로 공개해야 한다. device_id·user_id 는 계속 비공개
grant select (source, superseded_at) on public.answers to anon, authenticated;

drop policy answers_public_read on public.answers;
create policy answers_public_read on public.answers
  for select to anon, authenticated
  using (not is_hidden and not is_pending and superseded_at is null
         and exists (select 1 from public.questions q where q.id = question_id));

-- ═══ 3. 질문 상태 ════════════════════════════════════════
-- 공개 여부는 지금처럼 is_published + opens_at/closes_at 이 정한다 → 크론이 실패해도 제시각에 열리고 닫힌다.
-- status 는 관리자 화면용 값이고 트리거가 둘을 맞춘다. 오늘의 질문은 featured_on(날짜)을 그대로 쓴다.

alter table public.questions
  add column status text not null default 'scheduled'
    check (status in ('draft', 'scheduled', 'open', 'closed', 'hidden')),
  add column korea_pick_candidate boolean not null default false;

create or replace function public.questions_status_trg()
returns trigger language plpgsql set search_path = public as $$
declare
  v_changed boolean := tg_op = 'UPDATE' and new.status is distinct from old.status;
begin
  -- 초안·숨김
  if new.status in ('draft', 'hidden') then
    if tg_op = 'UPDATE' and not v_changed and new.is_published and not old.is_published then
      new.status := 'scheduled';  -- 대시보드에서 is_published 만 켠 경우: 아래에서 시각으로 정한다
    else
      new.is_published := false;
      return new;
    end if;
  end if;
  if not new.is_published then
    if v_changed and old.status in ('draft', 'hidden') then
      new.is_published := true;   -- 초안·숨김 → 공개
    else
      new.status := case when tg_op = 'UPDATE' and old.is_published then 'hidden' else 'draft' end;
      return new;
    end if;
  end if;
  -- 관리자가 바로 열기·마감을 누른 경우 시각을 맞춘다
  if v_changed and new.status = 'open' and new.opens_at > now() then
    new.opens_at := now();
  elsif v_changed and new.status = 'closed' and new.closes_at > now() then
    if new.opens_at >= now() then raise exception 'question_not_open_yet'; end if;
    new.closes_at := now();
  end if;
  new.status := case when now() < new.opens_at then 'scheduled'
                     when now() < new.closes_at then 'open'
                     else 'closed' end;
  return new;
end $$;

create trigger questions_status
  before insert or update on public.questions
  for each row execute function public.questions_status_trg();

-- 크론용: 시각이 지난 질문의 status 를 맞추고 바뀐 수를 돌려준다
create or replace function public.sync_question_status()
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  update questions set status = case when now() < opens_at then 'scheduled'
                                     when now() < closes_at then 'open' else 'closed' end
  where is_published
    and status is distinct from case when now() < opens_at then 'scheduled'
                                     when now() < closes_at then 'open' else 'closed' end;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

update public.questions set is_published = is_published;  -- 기존 질문의 status 채우기 (트리거)
create index questions_status_idx on public.questions (status, opens_at);

-- ═══ 4. 코리아픽 ═════════════════════════════════════════

create table public.korea_picks (
  id           bigint generated always as identity primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  question_id  bigint not null references public.questions on delete restrict,
  title        text not null check (char_length(title) between 2 and 80),
  subtitle     text,
  next_question_id bigint references public.questions on delete set null,  -- 이어지는 질문 ([나도 적어보기])
  pick_type    text not null default 'data' check (pick_type in ('data', 'editor')),
  theme        text check (theme in ('travel', 'food', 'product', 'content')),  -- 목록의 유형 필터 (여행·음식·제품·콘텐츠)
  segment      jsonb check (segment is null or jsonb_typeof(segment) = 'object'),  -- {"age_band":"20s","gender":"male"}
  sample_n     int,           -- 발행 시점의 실제 답 수 (트리거가 채움)
  as_of        date,          -- "… 기준" 날짜 (트리거가 채움)
  status       text not null default 'draft' check (status in ('draft', 'published')),
  is_sponsored boolean not null default false,
  sponsor_name text,
  cover_url    text,
  intro        text,
  surprise_items jsonb not null default '[]'  -- 의외의 선택: 항목명 배열 ["강릉", "속초"]
    check (jsonb_typeof(surprise_items) = 'array' and not jsonb_path_exists(surprise_items, 'strict $[*] ? (@.type() != "string")')),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (not is_sponsored or sponsor_name is not null),
  check (status = 'draft' or (published_at is not null and theme is not null))
);
create index korea_picks_published_idx on public.korea_picks (published_at desc) where status = 'published';
create index korea_picks_question_idx on public.korea_picks (question_id);
create index korea_picks_next_question_idx on public.korea_picks (next_question_id);
-- 주의: questions 로 가는 FK 가 둘이라 앱에서 묶어 읽을 때 이름을 적는다
--   questions!korea_picks_question_id_fkey(...), questions!korea_picks_next_question_id_fkey(...)

create table public.korea_pick_items (
  id              bigint generated always as identity primary key,
  pick_id         bigint not null references public.korea_picks on delete cascade,
  rank            smallint not null check (rank between 1 and 10),
  item_id         bigint references public.items on delete set null,
  headline        text not null check (char_length(headline) between 1 and 80),
  body            text,
  quote_answer_id uuid references public.answers on delete set null,
  -- [{"label": "...", "url": "https://...", "kind": "info" | "affiliate"}] 모양이 아니면 저장되지 않는다
  links           jsonb not null default '[]' check (jsonb_typeof(links) = 'array'
    and not jsonb_path_exists(links, 'strict $[*] ? (@.type() != "object")')
    and not jsonb_path_exists(links, '$[*] ? (!(@.label.type() == "string" && @.label != "" && @.url like_regex "^https?://" && (@.kind == "info" || @.kind == "affiliate")))')),
  image_url       text,
  picked_n        int,        -- 발행 시점에 이 항목을 적은 수 (트리거가 채움)
  unique (pick_id, rank)
);
create index korea_pick_items_item_idx on public.korea_pick_items (item_id);
create index korea_pick_items_quote_idx on public.korea_pick_items (quote_answer_id);

-- 발행 조건: 실제 답(세그먼트면 그 집단) 30개 이상. 모자라면 pick_type 'editor' 로만 낼 수 있다
create or replace function public.korea_picks_publish_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  new.updated_at := now();
  if new.status <> 'published' or (tg_op = 'UPDATE' and old.status = 'published') then return new; end if;
  if not exists (select 1 from korea_pick_items where pick_id = new.id) then
    raise exception 'pick_items_required';  -- 초안으로 저장하고 항목을 넣은 뒤 발행한다
  end if;
  select coalesce(array_agg(a.id), '{}') into v_ids
  from answers a left join profiles p on p.user_id = a.user_id and p.consent_demo
  where a.question_id = new.question_id
    and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    and (new.segment is null
         or (p.user_id is not null
             and (new.segment ->> 'age_band' is null or p.age_band = new.segment ->> 'age_band')
             and (new.segment ->> 'gender' is null or p.gender = new.segment ->> 'gender')));
  if cardinality(v_ids) < 30 and (new.pick_type = 'data' or new.segment is not null) then
    raise exception 'not_enough_answers';
  end if;
  new.sample_n := cardinality(v_ids);
  new.as_of := (now() at time zone 'Asia/Seoul')::date;
  new.published_at := coalesce(new.published_at, now());
  update korea_pick_items k set picked_n = case when k.item_id is null then null else
    (select count(*) from answer_items ai where ai.item_id = item_root(k.item_id) and ai.answer_id = any (v_ids)) end
  where k.pick_id = new.id;
  return new;
end $$;

create trigger korea_picks_publish
  before insert or update on public.korea_picks
  for each row execute function public.korea_picks_publish_trg();

-- ═══ 5. 집계: 실제 답만 ══════════════════════════════════

create or replace view public.item_mentions with (security_invoker = true) as
select i.question_id,
       i.id                  as item_id,
       i.display_name,
       count(*)::int         as mentions,
       min(a.created_at)     as first_mentioned_at
from public.items i
join public.answer_items ai on ai.item_id = i.id
join public.answers a       on a.id = ai.answer_id
where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
group by i.id;

create or replace view public.question_stats with (security_invoker = true) as
select q.id as question_id,
       (select count(*)::int from public.answers a
         where a.question_id = q.id
           and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null) as answer_count
from public.questions q;

create or replace function public.live_stats()
returns table (active_1h int, answers_today int)
language sql stable security definer set search_path = public as $$
  select
    (select count(distinct coalesce(user_id, device_id))::int from answers
      where created_at > now() - interval '1 hour'
        and source = 'user' and not is_hidden and superseded_at is null),
    (select count(*)::int from answers
      where created_at >= kst_today_start()
        and source = 'user' and not is_hidden and not is_pending and superseded_at is null)
$$;

create or replace function public.today_answer_counts()
returns table (question_id bigint, today int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    and a.created_at >= kst_today_start()
  group by a.question_id
$$;

create or replace function public.recent_answer_counts(p_hours int default 48)
returns table (question_id bigint, recent int)
language sql stable security definer set search_path = public as $$
  select a.question_id, count(*)::int
  from answers a
  join questions q on q.id = a.question_id and q.is_published and q.opens_at <= now()
  where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    and a.created_at > now() - make_interval(hours => least(greatest(p_hours, 1), 24 * 30))
  group by a.question_id
$$;

create or replace function public.topic_trends(p_limit int default 10)
returns table (topic_id bigint, slug text, name text, answers_7d int)
language sql stable security definer set search_path = public as $$
  select t.id, t.slug, t.name,
         coalesce((select count(*)::int from answers a
                    join question_topics qt2 on qt2.question_id = a.question_id and qt2.topic_id = t.id
                   where a.created_at > now() - interval '7 days'
                     and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null), 0)
  from topics t
  where exists (select 1 from question_topics qt join questions q on q.id = qt.question_id
                 where qt.topic_id = t.id and q.is_published and q.opens_at <= now())
  order by 4 desc, t.name
  limit least(greatest(p_limit, 1), 30)
$$;

create or replace function public.my_matches(p_answer_id uuid, p_limit int default 3)
returns table (answer_id uuid, nickname text, overlap int, matched_total int)
language sql stable security definer set search_path = public as $$
  with o as (
    select b.answer_id, count(*)::int as overlap
    from answer_items a
    join answer_items b on b.item_id = a.item_id and b.answer_id <> a.answer_id
    join answers me  on me.id = a.answer_id
    join answers ans on ans.id = b.answer_id
    where a.answer_id = p_answer_id
      and me.source = 'user' and not me.is_hidden
      and ans.source = 'user' and not ans.is_hidden and not ans.is_pending and ans.superseded_at is null
      and ans.device_id <> me.device_id
      and (ans.user_id is null or ans.user_id is distinct from me.user_id)
    group by b.answer_id
  )
  select o.answer_id, ans.nickname, o.overlap, (count(*) over ())::int
  from o join answers ans on ans.id = o.answer_id
  order by o.overlap desc, ans.like_count desc, ans.created_at desc
  limit least(greatest(p_limit, 0), 10)
$$;

-- 표시 이름 = 실제 답에서 가장 많이 쓰인 표기 (에디터 표기는 세지 않는다)
create or replace function public.refresh_display_name(p_item_id bigint)
returns void
language sql security definer set search_path = public as $$
  update items i set display_name = s.raw
  from (
    select btrim(ai.raw_text) as raw
    from answer_items ai
    join answers a on a.id = ai.answer_id
    where ai.item_id = p_item_id
      and a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
    group by btrim(ai.raw_text)
    order by count(*) desc, min(a.created_at) asc
    limit 1
  ) s
  where i.id = p_item_id
    and not i.display_locked
    and i.display_name is distinct from s.raw
$$;

-- ═══ 6. 내 것 = 이 기기 + 이 기기가 연결된 회원 ════════════

create or replace function public.owned_answers(p_device_id uuid)
returns setof public.answers
language sql stable security definer set search_path = public as $$
  select a.* from answers a
  where a.source = 'user' and a.superseded_at is null
    and (a.device_id = p_device_id
         or a.user_id = (select d.user_id from devices d where d.device_id = p_device_id))
$$;

create or replace function public.vault_stats(p_device_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'questions', (select count(*) from owned_answers(p_device_id)),
    'items',     (select count(*) from answer_items ai join owned_answers(p_device_id) a on a.id = ai.answer_id),
    'shared',    (select count(*) from answer_items ai
                  join owned_answers(p_device_id) a on a.id = ai.answer_id
                  join item_mentions m on m.item_id = ai.item_id
                  where m.mentions >= 2)
  )
$$;

create or replace function public.delete_answer(p_answer_id uuid, p_device_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v answers;
begin
  select * into v from owned_answers(p_device_id) where id = p_answer_id;
  if not found then return false; end if;
  -- 같은 질문에서 내려가 있던 내 답도 함께 지운다
  if v.user_id is not null then
    delete from answers where question_id = v.question_id and user_id = v.user_id
                          and source = 'user' and superseded_at is not null;
  end if;
  delete from answers where id = v.id;
  return true;
end $$;

create or replace function public.set_nickname(p_device_id uuid, p_nickname text)
returns text language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  p_nickname := btrim(coalesce(p_nickname, ''));
  if char_length(p_nickname) not between 2 and 12 then raise exception 'invalid_nickname'; end if;
  if contains_banned(p_nickname) then raise exception 'banned_content'; end if;
  v_user := (register_device(p_device_id)).user_id;
  update devices set nickname = p_nickname, nickname_custom = true
  where device_id = p_device_id or user_id = v_user;
  update answers set nickname = p_nickname
  where source = 'user' and (device_id = p_device_id or user_id = v_user);
  update profiles set nickname = p_nickname, updated_at = now() where user_id = v_user;
  return p_nickname;
end $$;

-- 기기를 회원에 연결 (로그인 뒤 서버가 부른다. /welcome 을 마쳐 profiles 가 있어야 한다)
-- 다른 회원에 연결된 기기면 옮기지 않고 linked=false → 앱이 새 기기 쿠키를 발급해 다시 부른다
create or replace function public.link_device(p_device_id uuid, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_device devices;
  v_nick   text;
  v_lost   uuid[];
  v_n      int;
begin
  select nickname into v_nick from profiles where user_id = p_user_id;
  if not found then raise exception 'profile_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('link:' || p_user_id::text, 0));
  v_device := register_device(p_device_id);
  if v_device.user_id is not null and v_device.user_id <> p_user_id then
    return jsonb_build_object('linked', false, 'reason', 'other_user');
  end if;

  -- 같은 질문에 답이 여럿이면 가장 최근 것만 남긴다
  with mine as (
    select id, row_number() over (partition by question_id order by updated_at desc, created_at desc, id) as rn
    from answers
    where source = 'user' and superseded_at is null
      and (user_id = p_user_id or (device_id = p_device_id and user_id is null))
  ), down as (
    update answers a set superseded_at = now() from mine where mine.id = a.id and mine.rn > 1 returning a.id
  )
  select coalesce(array_agg(id), '{}') into v_lost from down;

  update answers set user_id = p_user_id, nickname = v_nick
  where source = 'user' and device_id = p_device_id and user_id is null;
  get diagnostics v_n = row_count;
  update devices set user_id = p_user_id, nickname = v_nick, nickname_custom = true where device_id = p_device_id;

  perform refresh_display_name(s.item_id)
  from (select distinct item_id from answer_items where answer_id = any (v_lost)) s;
  return jsonb_build_object('linked', true, 'answers', v_n, 'superseded', cardinality(v_lost));
end $$;

-- 탈퇴: 답을 지우거나(true) 이름·기기·계정 연결을 끊고 남긴다(false). 이어서 서버가 auth 계정을 지운다
create or replace function public.withdraw_member(p_user_id uuid, p_delete_answers boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from answers where user_id = p_user_id and source = 'user'
                        and (p_delete_answers or superseded_at is not null);
  update answers set user_id = null, device_id = gen_random_uuid(), nickname = '탈퇴한 픽커', ip_hash = null
  where user_id = p_user_id and source = 'user';
  delete from devices where user_id = p_user_id;
  delete from profiles where user_id = p_user_id;
end $$;

-- ═══ 7. 답변 등록: 항목 연결을 함수로 빼서 에디터 픽과 함께 쓴다 ═══

-- 항목 글자 검사 → 빈 칸을 뺀 목록
create or replace function public.clean_items(p_items text[], p_max int)
returns text[] language plpgsql stable security definer set search_path = public as $$
declare v_items text[]; v_raw text;
begin
  select array_agg(btrim(x) order by ord) into v_items
  from unnest(coalesce(p_items, '{}')) with ordinality as t(x, ord)
  where btrim(x) <> '';
  if v_items is null or cardinality(v_items) > p_max then raise exception 'invalid_items'; end if;
  foreach v_raw in array v_items loop
    if char_length(v_raw) > 40 then raise exception 'item_too_long'; end if;
    if contains_banned(v_raw) then raise exception 'banned_content'; end if;
  end loop;
  return v_items;
end $$;

-- 답변의 항목을 새로 쓴다: ① 별칭 ② 같은 정리값의 항목 ③ 새 항목(+ 병합 검토 적재)
create or replace function public.write_answer_items(p_answer_id uuid, p_question_id bigint, p_items text[])
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_raw text; v_norm text; v_item_id bigint; v_pos int := 0;
  v_seen text[] := '{}';
  v_new_ids bigint[] := '{}';
begin
  delete from answer_items where answer_id = p_answer_id;
  foreach v_raw in array p_items loop
    v_norm := normalize_item(v_raw);
    continue when v_norm = '' or v_norm = any (v_seen);
    v_seen := v_seen || v_norm;

    -- 같은 항목이 동시에 처음 들어오는 경우를 막는 잠금
    perform pg_advisory_xact_lock(hashtextextended(p_question_id::text || ':' || v_norm, 0));
    v_item_id := null;
    select item_root(item_id) into v_item_id from item_aliases
    where question_id = p_question_id and normalized = v_norm;
    if v_item_id is null then
      select id into v_item_id from items
      where question_id = p_question_id and normalized = v_norm and merged_into is null
      order by id limit 1;
      if v_item_id is null then
        insert into items (question_id, display_name, normalized)
        values (p_question_id, v_raw, v_norm) returning id into v_item_id;
        v_new_ids := v_new_ids || v_item_id;
      end if;
      insert into item_aliases (question_id, normalized, item_id) values (p_question_id, v_norm, v_item_id)
      on conflict do nothing;
    end if;

    v_pos := v_pos + 1;
    insert into answer_items (answer_id, item_id, raw_text, position)
    values (p_answer_id, v_item_id, v_raw, v_pos)
    on conflict (answer_id, item_id) do nothing;  -- 다른 정리값이 같은 항목(별칭)에 연결된 경우
  end loop;

  if v_pos = 0 then raise exception 'invalid_items'; end if;
  update answers set item_count = (select count(*) from answer_items where answer_id = p_answer_id)
  where id = p_answer_id;
  foreach v_item_id in array v_new_ids loop
    perform queue_merge_candidates(v_item_id);
  end loop;
end $$;

-- v2 와 이름·인자·반환이 같다. 달라진 점: 회원에 연결된 기기면 회원의 답을 찾고 user_id 를 남긴다
create or replace function public.submit_answer(
  p_question_id bigint,
  p_device_id   uuid,
  p_ip_hash     text,
  p_nickname    text,
  p_items       text[],
  p_note        text,
  p_variant     text default null
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  q          questions;
  v_device   devices;
  v_answer   answers;
  v_is_edit  boolean := false;
  v_pending  boolean := false;
  v_items    text[];
  v_answer_id uuid;
  v_nickname text;
begin
  select * into q from questions where id = p_question_id and is_published;
  if not found then raise exception 'question_not_found'; end if;
  if now() < q.opens_at or now() >= q.closes_at then raise exception 'question_closed'; end if;

  p_nickname := nullif(btrim(coalesce(p_nickname, '')), '');
  p_note := nullif(btrim(coalesce(p_note, '')), '');
  if p_nickname is not null and char_length(p_nickname) not between 2 and 12 then raise exception 'invalid_nickname'; end if;
  if p_note is not null and char_length(p_note) > 60 then raise exception 'note_too_long'; end if;
  v_items := clean_items(p_items, q.max_items);
  if contains_banned(p_nickname) or contains_banned(p_note) then raise exception 'banned_content'; end if;

  -- 기기: 없으면 만들고(자동 이름), 닉네임을 직접 보냈고 아직 자동 이름이면 그 이름으로
  v_device := register_device(p_device_id, p_variant);
  if p_nickname is not null and not v_device.nickname_custom then
    update devices set nickname = p_nickname, nickname_custom = true
    where device_id = p_device_id returning * into v_device;
  end if;
  v_nickname := coalesce(p_nickname, v_device.nickname);

  -- IP 해시는 7일 후 지운다 (pg_cron 없이 등록 때마다 정리)
  update answers set ip_hash = null
  where ip_hash is not null and created_at < now() - interval '7 days';

  select * into v_answer from answers
  where question_id = q.id and source = 'user' and superseded_at is null
    and (device_id = p_device_id or user_id = v_device.user_id)
  for update;

  if found then
    v_is_edit := true;
    v_answer_id := v_answer.id;
    update answers set nickname = v_nickname, note = p_note, updated_at = now()
    where id = v_answer_id;
  else
    if (select count(*) from answers
        where device_id = p_device_id and created_at > now() - interval '1 day') >= 30
       or (p_ip_hash is not null and (
        select count(*) from answers
        where ip_hash = p_ip_hash and created_at > now() - interval '1 day') >= 20) then
      v_pending := true;
    end if;
    insert into answers (question_id, device_id, user_id, nickname, note, ip_hash, is_pending)
    values (q.id, p_device_id, v_device.user_id, v_nickname, p_note, p_ip_hash, v_pending)
    returning id into v_answer_id;
  end if;

  perform write_answer_items(v_answer_id, q.id, v_items);

  return jsonb_build_object('answer_id', v_answer_id, 'is_edit', v_is_edit,
                            'pending', coalesce(v_answer.is_pending, v_pending),
                            'nickname', v_nickname, 'nickname_custom', v_device.nickname_custom);
end $$;

-- ═══ 8. 새 뷰 ════════════════════════════════════════════

-- 에디터 픽 항목 (공개. RLS 그대로 적용)
create view public.editor_picks with (security_invoker = true) as
select a.question_id, a.id as answer_id, ai.item_id, ai.raw_text, ai.position, a.note
from public.answers a
join public.answer_items ai on ai.answer_id = a.id
where a.source = 'editor' and not a.is_hidden;

-- 실제 답 지표 (서버 전용). day null = 전체
create view public.real_metrics as
select (a.created_at at time zone 'Asia/Seoul')::date as day,
       count(*)::int as answers,
       count(distinct coalesce(a.user_id, a.device_id))::int as participants
from public.answers a
where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
group by grouping sets (((a.created_at at time zone 'Asia/Seoul')::date), ());

-- 집단별 언급 (서버 전용): 통계 동의한 회원의 실제 답, 집단 답이 30개 이상인 것만.
-- age_band·gender 가 null 이면 "그 기준으로는 나누지 않음"
create view public.segment_mentions as
with base as (
  select a.id, a.question_id, p.age_band, nullif(p.gender, 'none') as gender
  from public.answers a
  join public.profiles p on p.user_id = a.user_id and p.consent_demo
  where a.source = 'user' and not a.is_hidden and not a.is_pending and a.superseded_at is null
), member as (
  select id, question_id, age_band, gender from base where age_band is not null and gender is not null
  union all
  select id, question_id, age_band, null from base where age_band is not null
  union all
  select id, question_id, null, gender from base where gender is not null
), seg as (
  select question_id, age_band, gender, count(*)::int as sample_n
  from member group by question_id, age_band, gender having count(*) >= 30
)
select s.question_id, s.age_band, s.gender, s.sample_n, i.id as item_id, i.display_name, count(*)::int as mentions
from seg s
join member m on m.question_id = s.question_id
             and m.age_band is not distinct from s.age_band and m.gender is not distinct from s.gender
join public.answer_items ai on ai.answer_id = m.id
join public.items i on i.id = ai.item_id
group by s.question_id, s.age_band, s.gender, s.sample_n, i.id;

-- ═══ 9. 관리자 함수 (로그인한 관리자 세션으로만 동작) ═══════

-- 에디터 픽 저장: 질문당 항목 1~5개. 예약·초안 질문에도 넣을 수 있다. 빈 목록이면 삭제
create or replace function public.admin_save_editor_pick(p_question_id bigint, p_items text[], p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_items text[]; v_max int;
begin
  perform assert_admin();
  select max_items into v_max from questions where id = p_question_id;
  if not found then raise exception 'question_not_found'; end if;
  if not exists (select 1 from unnest(coalesce(p_items, '{}')) x where btrim(x) <> '') then
    delete from answers where question_id = p_question_id and source = 'editor' and user_id = auth.uid();
    return null;
  end if;
  v_items := clean_items(p_items, v_max);
  p_note := nullif(btrim(coalesce(p_note, '')), '');
  if contains_banned(p_note) then raise exception 'banned_content'; end if;
  select id into v_id from answers
  where question_id = p_question_id and source = 'editor' and user_id = auth.uid() for update;
  if found then
    update answers set note = p_note, updated_at = now() where id = v_id;
  else
    insert into answers (question_id, user_id, source, nickname, note)
    values (p_question_id, auth.uid(), 'editor', '에디터', p_note) returning id into v_id;
  end if;
  perform write_answer_items(v_id, p_question_id, v_items);
  return v_id;
end $$;

-- 질문 CSV 일괄 등록. 한 행 = {열 이름: 값(글자)} 이고 열 이름은 CSV 그대로다:
--   title, category, topics("여행|겨울"), qtype, period_days 또는 closes_at, opens_at(한국 시간), placeholder_hint,
--   editor_picks("강릉|제주"), korea_pick_candidate, is_sponsored. 모르는 열(group 등)은 무시한다.
-- 한 행이라도 틀리면 "row 3: ..." 오류로 전부 취소한다. 제목과 여는 시각이 모두 같은 질문은 건너뛴다
-- (같은 파일을 두 번 올려도 늘지 않고, 예전 질문을 새 날짜로 다시 여는 것은 된다).
create or replace function public.admin_import_questions(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r        jsonb;
  v_n      int := 0;
  v_done   int := 0;
  v_skip   text[] := '{}';
  v_title  text;
  v_opens  timestamptz;
  v_closes timestamptz;
  v_topics text[];
  v_topic  text;
  v_tid    bigint;
  v_first  bigint;
  v_qid    bigint;
begin
  perform assert_admin();
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'invalid_rows'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_n := v_n + 1;
    begin
      v_title := btrim(coalesce(r ->> 'title', ''));
      v_opens := nullif(btrim(r ->> 'opens_at'), '')::timestamp at time zone 'Asia/Seoul';
      if v_opens is null then raise exception 'opens_at_required'; end if;
      if exists (select 1 from questions where title = v_title and opens_at = v_opens) then
        v_skip := v_skip || v_title;
        continue;
      end if;
      v_closes := coalesce(nullif(btrim(r ->> 'closes_at'), '')::timestamp at time zone 'Asia/Seoul',
                           v_opens + make_interval(days => nullif(btrim(r ->> 'period_days'), '')::int));
      if v_closes is null then raise exception 'period_days_or_closes_at_required'; end if;

      insert into questions (title, category, qtype, opens_at, closes_at, placeholder, is_sponsored, korea_pick_candidate)
      values (v_title, (r ->> 'category')::category, coalesce(nullif(btrim(r ->> 'qtype'), ''), 'taste'), v_opens, v_closes,
              nullif(btrim(r ->> 'placeholder_hint'), ''),
              coalesce(nullif(btrim(r ->> 'is_sponsored'), '')::boolean, false),
              coalesce(nullif(btrim(r ->> 'korea_pick_candidate'), '')::boolean, false))
      returning id into v_qid;

      v_topics := array(select btrim(x) from unnest(string_to_array(coalesce(r ->> 'topics', ''), '|')) x where btrim(x) <> '');
      if cardinality(v_topics) > 3 then raise exception 'too_many_topics'; end if;
      v_first := null;
      foreach v_topic in array v_topics loop
        select id into v_tid from topics where name = v_topic order by id limit 1;
        if v_tid is null then raise exception 'unknown_topic: %', v_topic; end if;
        insert into question_topics (question_id, topic_id) values (v_qid, v_tid) on conflict do nothing;
        v_first := coalesce(v_first, v_tid);
      end loop;
      update questions set topic_id = v_first where id = v_qid;

      if btrim(coalesce(r ->> 'editor_picks', '')) <> '' then
        perform admin_save_editor_pick(v_qid, string_to_array(r ->> 'editor_picks', '|'));
      end if;
      v_done := v_done + 1;
    exception when others then
      raise exception 'row %: %', v_n, sqlerrm;
    end;
  end loop;
  return jsonb_build_object('inserted', v_done, 'skipped', to_jsonb(v_skip));
end $$;

create or replace function public.admin_set_answer_hidden(p_answer_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform assert_admin();
  update answers set is_hidden = p_hidden, is_pending = false where id = p_answer_id;
  if not found then raise exception 'answer_not_found'; end if;
  perform refresh_display_name(item_id) from answer_items where answer_id = p_answer_id;
end $$;

-- 신고·보류 목록. 신고한 기기 ID 는 내보내지 않는다
create or replace function public.admin_report_queue(p_limit int default 100)
returns table (answer_id uuid, question_id bigint, question_title text, nickname text, note text, items text[],
               is_hidden boolean, is_pending boolean, reports int, reasons text[], first_reported_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  select a.id, a.question_id, q.title, a.nickname, a.note,
         array(select ai.raw_text from answer_items ai where ai.answer_id = a.id order by ai.position),
         a.is_hidden, a.is_pending,
         (select count(*)::int from reports r where r.answer_id = a.id),
         array(select distinct r.reason from reports r where r.answer_id = a.id and r.reason is not null),
         (select min(r.created_at) from reports r where r.answer_id = a.id)
  from answers a join questions q on q.id = a.question_id
  where a.is_pending or a.report_count > 0
  order by a.is_hidden desc, a.is_pending desc, a.created_at desc
  limit least(greatest(p_limit, 1), 500);
end $$;

-- 실제 지표: 한국 날짜별 실제 답·참여자·새 기기·새 회원. day 가 null 인 줄은 전체 합계
create or replace function public.admin_real_metrics(p_days int default 30)
returns table (day date, answers int, participants int, new_devices int, new_members int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_admin();
  return query
  with d as (
    select g::date as dd
    from generate_series((now() at time zone 'Asia/Seoul')::date - (least(greatest(p_days, 1), 366) - 1),
                         (now() at time zone 'Asia/Seoul')::date, interval '1 day') g
    union all select null::date
  )
  select d.dd, coalesce(m.answers, 0), coalesce(m.participants, 0),
         (select count(*)::int from devices v
           where d.dd is null or (v.created_at at time zone 'Asia/Seoul')::date = d.dd),
         (select count(*)::int from profiles p
           where not p.is_admin and (d.dd is null or (p.created_at at time zone 'Asia/Seoul')::date = d.dd))
  from d left join real_metrics m on m.day is not distinct from d.dd
  order by d.dd nulls first;
end $$;

-- ═══ 10. 보안 ════════════════════════════════════════════

alter table public.profiles         enable row level security;
alter table public.korea_picks      enable row level security;
alter table public.korea_pick_items enable row level security;

revoke all on public.profiles, public.korea_picks, public.korea_pick_items,
              public.editor_picks, public.real_metrics, public.segment_mentions from public, anon, authenticated;
grant all on public.profiles, public.korea_picks, public.korea_pick_items to service_role;
grant select on public.editor_picks, public.real_metrics, public.segment_mentions to service_role;
grant select on public.editor_picks, public.korea_picks, public.korea_pick_items to anon, authenticated;

-- profiles: 본인 것 읽기만. 수정은 서버를 거친다 (직접 열면 스스로 is_admin 을 켤 수 있다)
grant select on public.profiles to authenticated;
create policy profiles_self_read on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));

-- 코리아픽: 발행된 것만 공개
create policy korea_picks_public_read on public.korea_picks for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy korea_pick_items_public_read on public.korea_pick_items for select to anon, authenticated
  using (exists (select 1 from public.korea_picks p where p.id = pick_id));

-- 관리자: 테이블 권한은 authenticated 에 주고 RLS 가 is_admin() 으로 거른다
grant insert, update, delete on public.questions, public.question_topics, public.topics, public.series,
                                public.korea_picks, public.korea_pick_items to authenticated;
grant select, update (status) on public.merge_candidates to authenticated;
grant select, insert, delete on public.banned_words to authenticated;
grant select (display_locked), update (display_name, display_locked) on public.items to authenticated;

create policy questions_admin on public.questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy question_topics_admin on public.question_topics for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy topics_admin on public.topics for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy series_admin on public.series for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy korea_picks_admin on public.korea_picks for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy korea_pick_items_admin on public.korea_pick_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy merge_candidates_admin on public.merge_candidates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy banned_words_admin on public.banned_words for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy items_admin on public.items for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy answers_admin_read on public.answers for select to authenticated
  using ((select public.is_admin()));

-- 함수 권한: 모두 걷고 필요한 것만 준다 (이름·인자가 같은 기존 함수는 권한이 그대로 남는다)
revoke all on function public.is_admin()                                      from public, anon, authenticated;
revoke all on function public.assert_admin()                                  from public, anon, authenticated;
revoke all on function public.questions_status_trg()                          from public, anon, authenticated;
revoke all on function public.korea_picks_publish_trg()                       from public, anon, authenticated;
revoke all on function public.sync_question_status()                          from public, anon, authenticated;
revoke all on function public.owned_answers(uuid)                             from public, anon, authenticated;
revoke all on function public.link_device(uuid, uuid)                         from public, anon, authenticated;
revoke all on function public.withdraw_member(uuid, boolean)                  from public, anon, authenticated;
revoke all on function public.clean_items(text[], int)                        from public, anon, authenticated;
revoke all on function public.write_answer_items(uuid, bigint, text[])        from public, anon, authenticated;
revoke all on function public.admin_save_editor_pick(bigint, text[], text)    from public, anon, authenticated;
revoke all on function public.admin_set_answer_hidden(uuid, boolean)          from public, anon, authenticated;
revoke all on function public.admin_import_questions(jsonb)                   from public, anon, authenticated;
revoke all on function public.admin_report_queue(int)                         from public, anon, authenticated;
revoke all on function public.admin_real_metrics(int)                         from public, anon, authenticated;

grant execute on function public.is_admin()                                   to authenticated, service_role;
grant execute on function public.sync_question_status()                       to service_role;
grant execute on function public.owned_answers(uuid)                          to service_role;
grant execute on function public.link_device(uuid, uuid)                      to service_role;
grant execute on function public.withdraw_member(uuid, boolean)               to service_role;
grant execute on function public.admin_save_editor_pick(bigint, text[], text) to authenticated;
grant execute on function public.admin_set_answer_hidden(uuid, boolean)       to authenticated;
grant execute on function public.admin_import_questions(jsonb)                to authenticated;
grant execute on function public.admin_report_queue(int)                      to authenticated;
grant execute on function public.admin_real_metrics(int)                      to authenticated;
