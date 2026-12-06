-- v2 보안: 새 테이블 RLS, 컬럼 권한, 함수 권한.
-- anon 은 devices·merge_candidates 를 읽지 못한다. topics·series 는 공개.

alter table public.devices          enable row level security;
alter table public.topics           enable row level security;
alter table public.series           enable row level security;
alter table public.merge_candidates enable row level security;

grant select on public.topics, public.series to anon, authenticated;
create policy topics_public_read on public.topics for select to anon, authenticated using (true);
create policy series_public_read on public.series for select to anon, authenticated using (true);

-- answers: 공개 컬럼에 item_count 추가 (device_id, ip_hash, report_count 는 여전히 비공개)
grant select (item_count) on public.answers to anon, authenticated;
-- items: merged_into 공개 (표시명과 같은 수준). normalized 는 비공개 유지
grant select (merged_into) on public.items to anon, authenticated;

-- 다시 만든 함수는 권한이 초기화되므로 다시 준다
revoke all on function public.submit_answer(bigint, uuid, text, text, text[], text, text) from public, anon, authenticated;
revoke all on function public.search_items(bigint, text) from public, anon, authenticated;

-- 읽기 함수: anon 허용
grant execute on function public.normalize_item(text)               to anon, authenticated, service_role;
grant execute on function public.search_items(bigint, text)         to anon, authenticated, service_role;
grant execute on function public.find_similar_item(bigint, text)    to anon, authenticated, service_role;
grant execute on function public.get_surprises(bigint, int)         to anon, authenticated, service_role;
grant execute on function public.my_matches(uuid, int)              to anon, authenticated, service_role;
grant execute on function public.recent_answer_counts(int)          to anon, authenticated, service_role;

-- 서버(service_role) 전용
revoke all on function public.item_root(bigint)                       from public, anon, authenticated;
revoke all on function public.merge_items(bigint, bigint)             from public, anon, authenticated;
revoke all on function public.merge_candidates_decide()               from public, anon, authenticated;
revoke all on function public.queue_merge_candidates(bigint)          from public, anon, authenticated;
revoke all on function public.register_device(uuid, text)             from public, anon, authenticated;
revoke all on function public.set_nickname(uuid, text)                from public, anon, authenticated;
revoke all on function public.report_answer(uuid, uuid, text)         from public, anon, authenticated;
revoke all on function public.vault_stats(uuid)                       from public, anon, authenticated;
revoke all on function public.find_similar_item(bigint, text)         from public;
revoke all on function public.get_surprises(bigint, int)              from public;
revoke all on function public.my_matches(uuid, int)                   from public;
revoke all on function public.recent_answer_counts(int)               from public;

grant execute on function public.item_root(bigint)                                           to service_role;
grant execute on function public.merge_items(bigint, bigint)                                 to service_role;
grant execute on function public.queue_merge_candidates(bigint)                              to service_role;
grant execute on function public.register_device(uuid, text)                                 to service_role;
grant execute on function public.set_nickname(uuid, text)                                    to service_role;
grant execute on function public.submit_answer(bigint, uuid, text, text, text[], text, text) to service_role;
grant execute on function public.report_answer(uuid, uuid, text)                             to service_role;
grant execute on function public.vault_stats(uuid)                                           to service_role;

grant all on public.devices, public.topics, public.series, public.merge_candidates to service_role;
grant usage, select on all sequences in schema public to service_role;
