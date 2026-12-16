-- AdManager campaign management v1. Apply after migrations 0001-0005.
-- Campaign creative links are organization-scoped; screen totals derive from playlist assignments.
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  advertiser text not null check (length(btrim(advertiser)) > 0),
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  check (start_date is null or end_date is null or end_date >= start_date)
);

create table if not exists public.campaign_creatives (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  campaign_id uuid not null,
  creative_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (campaign_id, creative_id),
  foreign key (campaign_id, organization_id)
    references public.campaigns(id, organization_id) on delete cascade,
  foreign key (creative_id, organization_id)
    references public.creatives(id, organization_id) on delete cascade
);

create index if not exists campaigns_org_created_idx
  on public.campaigns (organization_id, created_at desc);
create index if not exists playback_events_org_creative_time_idx
  on public.playback_events (organization_id, creative_id, played_at desc);
create index if not exists campaign_creatives_org_campaign_idx
  on public.campaign_creatives (organization_id, campaign_id);
create index if not exists campaign_creatives_org_creative_idx
  on public.campaign_creatives (organization_id, creative_id);

alter table public.campaigns enable row level security;
alter table public.campaign_creatives enable row level security;
drop policy if exists campaigns_org_member_access on public.campaigns;
create policy campaigns_org_member_access on public.campaigns
  for all to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
drop policy if exists campaign_creatives_org_member_access on public.campaign_creatives;
create policy campaign_creatives_org_member_access on public.campaign_creatives
  for all to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
grant select, insert, update, delete on public.campaigns, public.campaign_creatives to authenticated;

-- Creates a campaign and its creative links in one transaction; IDs are checked against the caller's workspace.
create or replace function public.create_admanager_campaign(
  p_name text,
  p_advertiser text,
  p_start_date date default null,
  p_end_date date default null,
  p_creative_ids uuid[] default array[]::uuid[]
)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_org_id uuid;
  v_campaign_id uuid;
  v_ids uuid[] := coalesce(p_creative_ids, array[]::uuid[]);
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if p_name is null or btrim(p_name) = '' or p_advertiser is null or btrim(p_advertiser) = '' then
    raise exception 'Le nom de campagne et l’annonceur sont obligatoires';
  end if;
  if p_start_date is not null and p_end_date is not null and p_end_date < p_start_date then
    raise exception 'La date de fin doit être égale ou postérieure à la date de début';
  end if;
  select om.organization_id into v_org_id
  from public.organization_members om
  where om.user_id = auth.uid()
  order by om.created_at
  limit 1;
  if v_org_id is null then raise exception 'Aucun espace de travail associé à ce compte'; end if;

  if exists (
    select 1
    from unnest(v_ids) as requested(creative_id)
    left join public.creatives cr
      on cr.id = requested.creative_id and cr.organization_id = v_org_id
    where cr.id is null
  ) then raise exception 'Un ou plusieurs contenus ne sont pas dans votre espace'; end if;

  insert into public.campaigns (organization_id, name, advertiser, start_date, end_date)
  values (v_org_id, btrim(p_name), btrim(p_advertiser), p_start_date, p_end_date)
  returning id into v_campaign_id;

  insert into public.campaign_creatives (organization_id, campaign_id, creative_id)
  select v_org_id, v_campaign_id, requested.creative_id
  from (select distinct unnest(v_ids) as creative_id) requested;

  return jsonb_build_object(
    'id', v_campaign_id, 'name', btrim(p_name), 'advertiser', btrim(p_advertiser),
    'start_date', p_start_date, 'end_date', p_end_date
  );
end;
$$;
revoke all on function public.create_admanager_campaign(text, text, date, date, uuid[]) from public;
grant execute on function public.create_admanager_campaign(text, text, date, date, uuid[]) to authenticated;

-- Returns campaign-level start counts. Events are attributed only after the creative was linked to the campaign.
create or replace function public.get_campaign_report(p_days integer default 30)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  v_org_id uuid;
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 90);
  v_now timestamptz := now();
  v_since timestamptz;
  v_campaigns jsonb;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  select om.organization_id into v_org_id
  from public.organization_members om
  where om.user_id = auth.uid()
  order by om.created_at
  limit 1;
  if v_org_id is null then raise exception 'Aucun espace de travail associé à ce compte'; end if;
  v_since := v_now - make_interval(days => v_days);

  select coalesce(jsonb_agg(jsonb_build_object(
    'campaign_id', q.id, 'name', q.name, 'advertiser', q.advertiser,
    'start_date', q.start_date, 'end_date', q.end_date,
    'creative_count', q.creative_count, 'screens', q.screens, 'plays', q.plays
  ) order by q.created_at desc), '[]'::jsonb)
  into v_campaigns
  from (
    select c.id, c.name, c.advertiser, c.start_date, c.end_date, c.created_at,
      (select count(*)::integer from public.campaign_creatives cc
       where cc.organization_id = c.organization_id and cc.campaign_id = c.id) as creative_count,
      (select count(distinct pi.screen_id)::integer
       from public.campaign_creatives cc
       join public.screen_playlist_items pi
         on pi.organization_id = cc.organization_id and pi.creative_id = cc.creative_id
       where cc.organization_id = c.organization_id and cc.campaign_id = c.id) as screens,
      (select count(*)::integer
       from public.campaign_creatives cc
       join public.playback_events e
         on e.organization_id = cc.organization_id and e.creative_id = cc.creative_id
       where cc.organization_id = c.organization_id and cc.campaign_id = c.id
         and e.played_at >= v_since and e.played_at <= v_now and e.played_at >= cc.created_at) as plays
    from public.campaigns c
    where c.organization_id = v_org_id
  ) q;

  return jsonb_build_object('period_start', v_since, 'period_end', v_now, 'campaigns', v_campaigns);
end;
$$;
revoke all on function public.get_campaign_report(integer) from public;
grant execute on function public.get_campaign_report(integer) to authenticated;
