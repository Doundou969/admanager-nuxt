-- AdManager campaign editing and deletion v1. Apply after migration 0006.
-- Every operation is scoped to the authenticated user's selected organization.

create or replace function public.update_admanager_campaign(
  p_campaign_id uuid,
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
  v_ids uuid[] := coalesce(p_creative_ids, array[]::uuid[]);
  v_updated_id uuid;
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

  update public.campaigns
  set name = btrim(p_name), advertiser = btrim(p_advertiser),
      start_date = p_start_date, end_date = p_end_date, updated_at = now()
  where id = p_campaign_id and organization_id = v_org_id
  returning id into v_updated_id;
  if v_updated_id is null then raise exception 'Campagne introuvable dans votre espace'; end if;

  delete from public.campaign_creatives
  where organization_id = v_org_id and campaign_id = v_updated_id;
  insert into public.campaign_creatives (organization_id, campaign_id, creative_id)
  select v_org_id, v_updated_id, requested.creative_id
  from (select distinct unnest(v_ids) as creative_id) requested;

  return jsonb_build_object(
    'id', v_updated_id, 'name', btrim(p_name), 'advertiser', btrim(p_advertiser),
    'start_date', p_start_date, 'end_date', p_end_date
  );
end;
$$;
revoke all on function public.update_admanager_campaign(uuid, text, text, date, date, uuid[]) from public;
grant execute on function public.update_admanager_campaign(uuid, text, text, date, date, uuid[]) to authenticated;

create or replace function public.delete_admanager_campaign(p_campaign_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  v_org_id uuid;
  v_deleted_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  select om.organization_id into v_org_id
  from public.organization_members om
  where om.user_id = auth.uid()
  order by om.created_at
  limit 1;
  if v_org_id is null then raise exception 'Aucun espace de travail associé à ce compte'; end if;

  delete from public.campaigns
  where id = p_campaign_id and organization_id = v_org_id
  returning id into v_deleted_id;
  if v_deleted_id is null then raise exception 'Campagne introuvable dans votre espace'; end if;
  return true;
end;
$$;
revoke all on function public.delete_admanager_campaign(uuid) from public;
grant execute on function public.delete_admanager_campaign(uuid) to authenticated;
