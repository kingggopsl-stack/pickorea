-- v2 기존 데이터 이관 (handoff §2 "기존 데이터 이관"). 지우는 데이터 없음:
-- 병합된 항목 행은 merged_into 로 남고, 답변 원문(raw_text)은 그대로다.

-- 1. 모든 항목에 새 정리값 다시 적용 + 답변 원문의 새 정리값을 별칭으로 추가
update public.items set normalized = public.normalize_item(display_name)
where normalized is distinct from public.normalize_item(display_name);

insert into public.item_aliases (question_id, normalized, item_id)
select distinct on (i.question_id, public.normalize_item(ai.raw_text))
       i.question_id, public.normalize_item(ai.raw_text), ai.item_id
from public.answer_items ai join public.items i on i.id = ai.item_id
where public.normalize_item(ai.raw_text) <> ''
order by i.question_id, public.normalize_item(ai.raw_text), ai.item_id
on conflict do nothing;

insert into public.item_aliases (question_id, normalized, item_id)
select question_id, normalized, id from public.items where normalized <> ''
on conflict do nothing;

-- 2. 새 정리값이 같아진 항목 자동 병합 (언급이 가장 많은 항목으로, 같으면 먼저 생긴 항목으로)
do $$
declare r record;
begin
  for r in
    with c as (
      select i.id, i.question_id, i.normalized,
             (select count(*) from public.answer_items ai where ai.item_id = i.id) as n
      from public.items i where i.merged_into is null and i.normalized <> ''
    ), ranked as (
      select c.*, first_value(id) over (partition by question_id, normalized order by n desc, id) as keep_id
      from c
    )
    select id, keep_id from ranked where id <> keep_id
  loop
    perform public.merge_items(r.id, r.keep_id);
  end loop;
end $$;

-- 3. 답변별 항목 수
update public.answers a set item_count = s.n
from (select answer_id, count(*)::smallint as n from public.answer_items group by answer_id) s
where s.answer_id = a.id and a.item_count <> s.n;

-- 4. 유사도 0.45 이상인 같은 질문의 항목 쌍을 병합 검토 목록에 (언급이 적은 쪽이 item_a)
with c as (
  select i.id, i.question_id, i.normalized,
         (select count(*) from public.answer_items ai where ai.item_id = i.id) as n
  from public.items i where i.merged_into is null and char_length(i.normalized) >= 2
)
insert into public.merge_candidates (question_id, item_a, item_b, similarity)
select a.question_id,
       case when a.n < b.n or (a.n = b.n and a.id > b.id) then a.id else b.id end,
       case when a.n < b.n or (a.n = b.n and a.id > b.id) then b.id else a.id end,
       extensions.similarity(a.normalized, b.normalized)
from c a join c b on b.question_id = a.question_id and a.id < b.id
where extensions.similarity(a.normalized, b.normalized) >= 0.45
on conflict do nothing;

-- 5. 기존 답변의 닉네임으로 devices 채우기 (가장 최근 닉네임, 생성 시각 = 첫 답변)
insert into public.devices (device_id, nickname, nickname_custom, created_at, last_seen_at)
select d.device_id, d.nickname, true, s.first_at, s.last_at
from (select distinct on (device_id) device_id, nickname
      from public.answers order by device_id, updated_at desc) d
join (select device_id, min(created_at) as first_at, max(updated_at) as last_at
      from public.answers group by device_id) s using (device_id)
on conflict (device_id) do nothing;

-- 6. IP 해시 보관 7일로 단축
update public.answers set ip_hash = null
where ip_hash is not null and created_at < now() - interval '7 days';

-- 7. 질문 유형 기본값 (카테고리 기준). 주제·시리즈는 운영자가 대시보드에서 입력
update public.questions set qtype = case category
  when 'shop' then 'brand' when 'daily' then 'daily' else 'taste' end
where qtype = 'taste';
