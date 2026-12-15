-- AdManager media storage. Run after 0001_admanager_core.sql.
-- Objects live under <organization_uuid>/<unique-name>. The bucket is public because
-- token-based TV players do not have a Supabase user session; uploaded media is display content.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('admanager-media', 'admanager-media', true, 52428800, array['image/jpeg','image/png','image/webp','video/mp4'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Private writes: each authenticated user can upload/manage files only in an org
-- whose membership is checked against the existing RLS-protected membership table.
drop policy if exists admanager_media_insert_member on storage.objects;
create policy admanager_media_insert_member on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'admanager-media'
    and exists (
      select 1 from public.organization_members m
      where m.organization_id::text = (storage.foldername(name))[1]
        and m.user_id = auth.uid()
    )
  );

drop policy if exists admanager_media_update_member on storage.objects;
create policy admanager_media_update_member on storage.objects
  for update to authenticated
  using (
    bucket_id = 'admanager-media'
    and exists (
      select 1 from public.organization_members m
      where m.organization_id::text = (storage.foldername(name))[1]
        and m.user_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'admanager-media'
    and exists (
      select 1 from public.organization_members m
      where m.organization_id::text = (storage.foldername(name))[1]
        and m.user_id = auth.uid()
    )
  );

drop policy if exists admanager_media_delete_member on storage.objects;
create policy admanager_media_delete_member on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'admanager-media'
    and exists (
      select 1 from public.organization_members m
      where m.organization_id::text = (storage.foldername(name))[1]
        and m.user_id = auth.uid()
    )
  );
