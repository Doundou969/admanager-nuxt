-- AdManager weekly playlist scheduling v1. Run after 0003_playlist_scheduling.sql.
-- ISO weekdays: Monday=1 ... Sunday=7. Local times are evaluated in each row's IANA timezone.
alter table public.screen_playlist_items
  add column if not exists repeat_days smallint[],
  add column if not exists daily_start time without time zone,
  add column if not exists daily_end time without time zone,
  add column if not exists timezone text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='screen_playlist_items_valid_weekly_schedule' and conrelid='public.screen_playlist_items'::regclass) then
    alter table public.screen_playlist_items add constraint screen_playlist_items_valid_weekly_schedule check (
      (repeat_days is null and daily_start is null and daily_end is null and timezone is null)
      or
      (repeat_days is not null and cardinality(repeat_days) between 1 and 7
       and daily_start is not null and daily_end is not null and daily_start < daily_end
       and timezone is not null and btrim(timezone) <> ''
       and repeat_days <@ array[1,2,3,4,5,6,7]::smallint[]
       and starts_at is null and ends_at is null)
    );
  end if;
end $$;

create or replace function public.validate_playlist_timezone()
returns trigger language plpgsql set search_path = public
as $$
begin
  if new.repeat_days is not null then
    if cardinality(new.repeat_days) <> (select count(distinct day) from unnest(new.repeat_days) as days(day)) then
      raise exception 'repeat_days ne doit pas contenir de doublons';
    end if;
    if not exists (select 1 from pg_timezone_names where name = new.timezone) then
      raise exception 'Fuseau horaire IANA invalide: %', new.timezone;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists validate_playlist_timezone_trigger on public.screen_playlist_items;
create trigger validate_playlist_timezone_trigger
before insert or update of repeat_days, daily_start, daily_end, timezone
on public.screen_playlist_items
for each row execute function public.validate_playlist_timezone();

-- A playlist item is returned only when both its one-off window (if any) and
-- weekly day/time window (if any) are active. Old one-off schedules are unchanged.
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
        and (
          pi.repeat_days is null
          or (
            extract(isodow from (now() at time zone pi.timezone))::integer = any(pi.repeat_days::integer[])
            and (now() at time zone pi.timezone)::time >= pi.daily_start
            and (now() at time zone pi.timezone)::time < pi.daily_end
          )
        )
    ), '[]'::jsonb)
  )
  from public.screens s
  where s.device_token = p_device_token and s.is_active = true
  limit 1;
$$;
revoke all on function public.get_screen_playlist(text) from public;
grant execute on function public.get_screen_playlist(text) to anon, authenticated;
