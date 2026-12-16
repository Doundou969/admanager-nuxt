-- AdManager playback start reporting v1. Apply after migrations 0001-0004.
-- Counts player-side starts of scheduled creatives; it is not a certified audience/impression measurement.
create table if not exists public.playback_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  screen_id uuid not null references public.screens(id) on delete cascade,
  creative_id uuid not null references public.creatives(id) on delete cascade,
  played_at timestamptz not null default clock_timestamp()
);

create index if not exists playback_events_org_time_idx
  on public.playback_events (organization_id, played_at desc);
create index if not exists playback_events_screen_time_idx
  on public.playback_events (screen_id, played_at desc);

alter table public.playback_events enable row level security;
revoke all on table public.playback_events from anon, authenticated;

-- A public TV client may log only a valid screen token and a creative that is
-- currently assigned and scheduled for that screen. Token holders cannot read logs.
create or replace function public.record_screen_playback(p_device_token text, p_creative_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  v_screen_id uuid;
  v_org_id uuid;
  v_now timestamptz := clock_timestamp();
begin
  if p_device_token is null or p_creative_id is null then return false; end if;
  select s.id, s.organization_id into v_screen_id, v_org_id
  from public.screens s
  where s.device_token = p_device_token and s.is_active = true
  limit 1;
  if v_screen_id is null then return false; end if;

  if not exists (
    select 1
    from public.screen_playlist_items pi
    where pi.screen_id = v_screen_id
      and pi.organization_id = v_org_id
      and pi.creative_id = p_creative_id
      and (pi.starts_at is null or pi.starts_at <= v_now)
      and (pi.ends_at is null or pi.ends_at > v_now)
      and (
        pi.repeat_days is null
        or (
          extract(isodow from (v_now at time zone pi.timezone))::integer = any(pi.repeat_days::integer[])
          and (v_now at time zone pi.timezone)::time >= pi.daily_start
          and (v_now at time zone pi.timezone)::time < pi.daily_end
        )
      )
  ) then return false; end if;

  -- Suppress duplicate watcher calls caused by a near-simultaneous manifest refresh.
  if exists (
    select 1 from public.playback_events e
    where e.screen_id = v_screen_id and e.creative_id = p_creative_id
      and e.played_at >= v_now - interval '2 seconds'
  ) then return false; end if;

  insert into public.playback_events (organization_id, screen_id, creative_id, played_at)
  values (v_org_id, v_screen_id, p_creative_id, v_now);
  return true;
end;
$$;
revoke all on function public.record_screen_playback(text, uuid) from public;
grant execute on function public.record_screen_playback(text, uuid) to anon, authenticated;

-- Organization members receive aggregates only, bounded to at most 90 days.
create or replace function public.get_playback_report(p_days integer default 7)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_org_id uuid;
  v_days integer := least(greatest(coalesce(p_days, 7), 1), 90);
  v_now timestamptz := now();
  v_since timestamptz;
  v_total integer;
  v_screens jsonb;
  v_creatives jsonb;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  select om.organization_id into v_org_id
  from public.organization_members om
  where om.user_id = auth.uid()
  order by om.created_at
  limit 1;
  if v_org_id is null then raise exception 'Aucun espace de travail associé à ce compte'; end if;
  v_since := v_now - make_interval(days => v_days);

  select count(*)::integer into v_total
  from public.playback_events e
  where e.organization_id = v_org_id and e.played_at >= v_since and e.played_at <= v_now;

  select coalesce(jsonb_agg(jsonb_build_object(
    'screen_id', q.screen_id, 'name', q.name, 'location', q.location, 'plays', q.plays
  ) order by q.plays desc, q.name), '[]'::jsonb) into v_screens
  from (
    select s.id as screen_id, s.name, s.location, count(e.id)::integer as plays
    from public.screens s
    left join public.playback_events e
      on e.screen_id = s.id and e.organization_id = v_org_id
      and e.played_at >= v_since and e.played_at <= v_now
    where s.organization_id = v_org_id
    group by s.id, s.name, s.location
  ) q;

  select coalesce(jsonb_agg(jsonb_build_object(
    'creative_id', q.creative_id, 'title', q.title, 'type', q.content_type, 'plays', q.plays
  ) order by q.plays desc, q.title), '[]'::jsonb) into v_creatives
  from (
    select c.id as creative_id, c.title, c.content_type, count(e.id)::integer as plays
    from public.creatives c
    left join public.playback_events e
      on e.creative_id = c.id and e.organization_id = v_org_id
      and e.played_at >= v_since and e.played_at <= v_now
    where c.organization_id = v_org_id
    group by c.id, c.title, c.content_type
  ) q;

  return jsonb_build_object(
    'period_start', v_since,
    'period_end', v_now,
    'total_plays', v_total,
    'by_screen', v_screens,
    'by_creative', v_creatives
  );
end;
$$;
revoke all on function public.get_playback_report(integer) from public;
grant execute on function public.get_playback_report(integer) to authenticated;
