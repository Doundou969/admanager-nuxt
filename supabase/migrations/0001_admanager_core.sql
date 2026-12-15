-- AdManager cloud foundation: organizations, screens, creatives and playlists.
-- Run in the Supabase SQL Editor on a new project. All customer tables use RLS.
create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create or replace function public.is_org_member(org_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.organization_members m where m.organization_id = org_id and m.user_id = auth.uid()); $$;

create or replace function public.is_org_admin(org_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.organization_members m where m.organization_id = org_id and m.user_id = auth.uid() and m.role in ('owner','admin')); $$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.is_org_admin(uuid) from public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;

create table if not exists public.screens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  location text not null default '',
  device_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

create table if not exists public.creatives (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  content_type text not null default 'slide',
  asset_url text,
  background_color text not null default '#6558e8',
  duration_seconds integer not null default 8 check (duration_seconds between 3 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

create table if not exists public.screen_playlist_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  screen_id uuid not null,
  creative_id uuid not null,
  position integer not null check (position >= 0),
  duration_seconds integer not null default 8 check (duration_seconds between 3 and 600),
  created_at timestamptz not null default now(),
  foreign key (screen_id, organization_id) references public.screens(id, organization_id) on delete cascade,
  foreign key (creative_id, organization_id) references public.creatives(id, organization_id) on delete cascade,
  unique (screen_id, position)
);

create index if not exists screens_org_idx on public.screens(organization_id);
create index if not exists creatives_org_idx on public.creatives(organization_id);
create index if not exists playlist_screen_position_idx on public.screen_playlist_items(screen_id, position);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.screens enable row level security;
alter table public.creatives enable row level security;
alter table public.screen_playlist_items enable row level security;

drop policy if exists org_select_member on public.organizations;
create policy org_select_member on public.organizations for select to authenticated using (public.is_org_member(id));
drop policy if exists org_update_admin on public.organizations;
create policy org_update_admin on public.organizations for update to authenticated using (public.is_org_admin(id)) with check (public.is_org_admin(id));

drop policy if exists members_select_same_org on public.organization_members;
create policy members_select_same_org on public.organization_members for select to authenticated using (user_id = auth.uid() or public.is_org_member(organization_id));

drop policy if exists screens_org_access on public.screens;
create policy screens_org_access on public.screens for all to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
drop policy if exists creatives_org_access on public.creatives;
create policy creatives_org_access on public.creatives for all to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
drop policy if exists playlist_org_access on public.screen_playlist_items;
create policy playlist_org_access on public.screen_playlist_items for all to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

grant select, update on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant select, insert, update, delete on public.screens, public.creatives, public.screen_playlist_items to authenticated;

-- Each new authenticated user gets a private starter organization.
create or replace function public.create_admanager_workspace_for_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare new_org_id uuid;
declare workspace_name text;
begin
  workspace_name := coalesce(nullif(new.raw_user_meta_data->>'organization_name',''), nullif(split_part(coalesce(new.email, 'Mon espace'), '@', 1), ''), 'Mon espace');
  insert into public.organizations(name) values (workspace_name) returning id into new_org_id;
  insert into public.organization_members(organization_id, user_id, role) values (new_org_id, new.id, 'owner');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_admanager on auth.users;
create trigger on_auth_user_created_admanager after insert on auth.users for each row execute procedure public.create_admanager_workspace_for_user();

-- TV/player reads only a published playback manifest using its high-entropy device token.
-- Do not expose the service_role key to the browser. This function returns only display fields.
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
    ), '[]'::jsonb)
  )
  from public.screens s
  where s.device_token = p_device_token and s.is_active = true
  limit 1;
$$;
revoke all on function public.get_screen_playlist(text) from public;
grant execute on function public.get_screen_playlist(text) to anon, authenticated;
