-- 코리아픽 사진 저장소 (자동 생성: node supabase/beta/build.mjs). dev 프로젝트의 SQL Editor 에서 한 번 실행
begin;

-- 코리아픽 사진 저장소. 보는 것은 누구나(공개 주소), 올리고 지우는 것은 관리자만.
-- 두 번 실행해도 된다
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('picks', 'picks', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists picks_images_admin on storage.objects;
create policy picks_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'picks' and (select beta.is_admin()))
  with check (bucket_id = 'picks' and (select beta.is_admin()));


commit;
