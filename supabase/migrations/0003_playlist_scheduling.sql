-- AdManager playlist scheduling v1: absolute date/time windows per screen playlist item.
-- Times are stored as timestamptz; the UI converts the phone's local time to UTC.
alter table public.screen_playlist_items
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'screen_playlist_items_valid_schedule'
      and conrelid = 'public.screen_playlist_items'::regclass
  ) then
    alter table public.screen_playlist_items
      add constraint screen_playlist_items_valid_schedule
      check (starts_at is null or ends_at is null or ends_at > starts_at);
  end if;
end $$;

-- Anonymous TV/player clients receive only playlist items active at the current instant.
create or replace function public.get_screen_playlist(p_device_token text)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'screen', jsonb_build_object('name', s.name, 'location', s.location),
    'playlist', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'type', c.content_type,
        'asset_url', c.asset_url, 'background_color', c.background_color,
        'duration_seconds', coalesce(pi.duration_seconds, c.duration_seconds), 'position', pi.position
      ) order by pi.position)
      from public.screen_playlist_items pi
      join public.creatives c on c.id = pi.creative_id and c.organization_id = pi.organization_id
      where pi.screen_id = s.id
        and (pi.starts_at is null or pi.starts_at <= now())
        and (pi.ends_at is null or pi.ends_at > now())
    ), '[]'::jsonb)
  )
  from public.screens s
  where s.device_token = p_device_token and s.is_active = true
  limit 1;
$$;
revoke all on function public.get_screen_playlist(text) from public;
grant execute on function public.get_screen_playlist(text) to anon, authenticated;
