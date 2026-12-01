create table public.barangays (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 120),
  city text not null default 'Panabo City'
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  barangay_id uuid not null references public.barangays(id),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null check (length(trim(description)) between 1 and 1000),
  eligibility text not null check (length(trim(eligibility)) between 1 and 1000),
  published boolean not null default false,
  demo boolean not null default true,
  verified_at timestamptz,
  revision uuid not null unique default gen_random_uuid(),
  unique (barangay_id, name),
  check (demo or verified_at is not null)
);

create table public.requirements (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  position integer not null check (position > 0),
  name text not null check (length(trim(name)) between 1 and 500),
  note text not null default '' check (length(note) <= 1000),
  applies_when text not null default 'always' check (applies_when in ('always','first-time','repeat','minor','representative','employment','school','medical','education','address')),
  unique (service_id, position)
);

create table public.application_steps (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  position integer not null check (position > 0),
  instruction text not null check (length(trim(instruction)) between 1 and 1000),
  unique (service_id, position)
);

create table public.service_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.checklist_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  service_revision uuid not null,
  answers jsonb not null check (coalesce((
    jsonb_typeof(answers) = 'object' and
    answers ?& array['firstTime','category','visitor','purpose'] and
    answers->>'firstTime' in ('first-time','repeat') and
    answers->>'category' in ('adult','minor') and
    answers->>'visitor' in ('self','representative') and
    answers->>'purpose' in ('general','employment','school','medical','education','address') and
    answers - array['firstTime','category','visitor','purpose'] = '{}'::jsonb
  ), false)),
  checked_ids uuid[] not null default '{}' check (cardinality(checked_ids) <= 100),
  primary key (user_id, service_id)
);

alter table public.barangays enable row level security;
alter table public.services enable row level security;
alter table public.requirements enable row level security;
alter table public.application_steps enable row level security;
alter table public.service_admins enable row level security;
alter table public.checklist_progress enable row level security;

revoke all on public.barangays, public.services, public.requirements, public.application_steps, public.service_admins, public.checklist_progress from anon, authenticated;
grant select on public.barangays, public.services, public.requirements, public.application_steps to anon, authenticated;
grant select on public.service_admins to authenticated;
grant select, insert, update, delete on public.checklist_progress to authenticated;

create policy "Read barangay names" on public.barangays for select to anon, authenticated using (true);
create policy "Read own administrator membership" on public.service_admins for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read published services" on public.services for select to anon, authenticated using (published);
create policy "Read visible requirements" on public.requirements for select to anon, authenticated using (exists (select 1 from public.services s where s.id = service_id));
create policy "Read visible steps" on public.application_steps for select to anon, authenticated using (exists (select 1 from public.services s where s.id = service_id));

create policy "Admin read services" on public.services for select to authenticated
  using (exists (select 1 from public.service_admins));

create policy "Read own checklist" on public.checklist_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "Delete own checklist" on public.checklist_progress for delete to authenticated using ((select auth.uid()) = user_id);
create policy "Create own current checklist" on public.checklist_progress for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.services s where s.id = service_id and s.published and s.revision = service_revision)
);
create policy "Update own current checklist" on public.checklist_progress for update to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id and exists (select 1 from public.services s where s.id = service_id and s.published and s.revision = service_revision)
);

create function public.save_catalog_service(
  p_id uuid, p_revision uuid, p_barangay_id uuid, p_name text, p_description text,
  p_eligibility text, p_published boolean, p_demo boolean, p_requirements jsonb, p_steps jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  saved_id uuid;
begin
  if not exists (select 1 from public.service_admins where user_id = auth.uid()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_requirements) is distinct from 'array' or jsonb_typeof(p_steps) is distinct from 'array' then
    raise exception 'Requirements and steps must be lists';
  end if;
  if jsonb_array_length(p_requirements) not between 1 and 100 or jsonb_array_length(p_steps) not between 1 and 50 then
    raise exception 'Provide 1-100 requirements and 1-50 steps';
  end if;

  if not exists (select 1 from jsonb_array_elements(p_requirements) item where coalesce(item->>'applies_when','always') = 'always') then
    raise exception 'Provide at least one requirement for everyone';
  end if;

  if p_id is null then
    insert into public.services (barangay_id, name, description, eligibility, published, demo, verified_at)
    values (p_barangay_id, trim(p_name), trim(p_description), trim(p_eligibility), p_published, p_demo,
      case when not p_demo then now() end)
    returning id into saved_id;
  else
    update public.services set barangay_id = p_barangay_id, name = trim(p_name), description = trim(p_description),
      eligibility = trim(p_eligibility), published = p_published, demo = p_demo,
      verified_at = case when not p_demo then now() end, revision = gen_random_uuid()
    where id = p_id and revision = p_revision returning id into saved_id;
    if saved_id is null then
      raise exception 'This service changed. Reload it before saving.';
    end if;
    delete from public.requirements where service_id = saved_id;
    delete from public.application_steps where service_id = saved_id;
  end if;

  insert into public.requirements (service_id, position, name, note, applies_when)
  select saved_id, pos::integer, trim(item->>'name'), coalesce(item->>'note', ''), coalesce(item->>'applies_when', 'always')
    from jsonb_array_elements(p_requirements) with ordinality as req(item, pos);

  insert into public.application_steps (service_id, position, instruction)
  select saved_id, pos::integer, trim(instruction)
    from jsonb_array_elements_text(p_steps) with ordinality as step(instruction, pos);

  return saved_id;
end;
$$;

revoke all on function public.save_catalog_service(uuid,uuid,uuid,text,text,text,boolean,boolean,jsonb,jsonb) from public, anon;
grant execute on function public.save_catalog_service(uuid,uuid,uuid,text,text,text,boolean,boolean,jsonb,jsonb) to authenticated;

create function public.delete_catalog_service(p_id uuid, p_revision uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.service_admins where user_id = auth.uid()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  delete from public.services where id = p_id and revision = p_revision;
  return found;
end;
$$;

revoke all on function public.delete_catalog_service(uuid,uuid) from public, anon;
grant execute on function public.delete_catalog_service(uuid,uuid) to authenticated;
