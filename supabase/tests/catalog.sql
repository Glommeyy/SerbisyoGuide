-- Run against a development PostgreSQL/Supabase database after the migration and seed.
begin;
insert into auth.users(id,email) values
 ('aaaaaaaa-0000-4000-8000-000000000001','resident-a@example.invalid'),
 ('aaaaaaaa-0000-4000-8000-000000000002','resident-b@example.invalid'),
 ('aaaaaaaa-0000-4000-8000-000000000003','admin@example.invalid');
insert into public.service_admins values ('aaaaaaaa-0000-4000-8000-000000000003');

set local role anon;
do $$
begin
  if (select count(*) from public.services where id::text like '20000000-0000-4000-8000-%') <> 3 then
    raise exception 'Expected three seeded services visible to anonymous visitors';
  end if;
  if exists (select 1 from public.requirements) then raise exception 'Requirements were visible without sign-in'; end if;
  if exists (select 1 from public.application_steps) then raise exception 'Application steps were visible without sign-in'; end if;
  if has_column_privilege('public.services', 'eligibility', 'SELECT') then raise exception 'Eligibility was visible without sign-in'; end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',true);
insert into public.checklist_progress (service_id,service_revision,answers,checked_ids)
select s.id,s.revision,'{"firstTime":"first-time","category":"adult","visitor":"self","purpose":"general"}',array[r.id]
from public.services s join public.requirements r on r.service_id=s.id and r.position=1
where s.id='20000000-0000-4000-8000-000000000001';
do $$
begin
  if (select count(*) from public.checklist_progress) <> 1 then
    raise exception 'Resident could not read their own progress';
  end if;
  begin
    update public.checklist_progress set answers = '{"firstTime":null,"category":"adult","visitor":"self","purpose":"general"}';
    raise exception 'Invalid answers passed database validation';
  exception when check_violation then null;
  end;
  if exists (select 1 from public.service_admins) then raise exception 'Resident acquired admin membership'; end if;
  begin
    perform public.save_catalog_service(null,null,null,'Unauthorized','Description','Eligibility',false,true,'[]','[]');
    raise exception 'Resident admin operation was accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000002',true);
do $$
begin
  if exists (select 1 from public.checklist_progress) then raise exception 'Progress crossed accounts'; end if;
end $$;

select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000003',true);
do $$
declare
  target uuid;
  prior_rev uuid;
  published_rev uuid;
begin
  target := public.save_catalog_service(null,null,'10000000-0000-4000-8000-000000000001',
    'Draft validation','Test description','Test eligibility',false,true,
    '[{"name":"Sample ID","applies_when":"always"}]','["Step one","Step two"]');
  select revision into prior_rev from public.services where id=target;
  if not exists (select 1 from public.application_steps where service_id=target and position=2) then raise exception 'Steps were not ordered'; end if;

  perform set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',true);
  if exists (select 1 from public.services where id=target) then raise exception 'Draft was visible to residents'; end if;
  if exists (select 1 from public.requirements where service_id=target) then raise exception 'Draft documents were visible'; end if;

  perform set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000003',true);
  perform public.save_catalog_service(target,prior_rev,'10000000-0000-4000-8000-000000000001',
    'Published validation','Updated description','Updated eligibility',true,false,
    '[{"name":"Updated ID","applies_when":"always"}]','["Updated step"]');
  select revision into published_rev from public.services where id=target;
  if published_rev=prior_rev then raise exception 'Catalog edit did not change the checklist revision'; end if;
  begin
    update public.services set description='Bypassed editor' where id=target;
    raise exception 'Direct catalog mutation was accepted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',true);
  if not exists (select 1 from public.services where id=target and verified_at is not null) then raise exception 'Published service did not become visible'; end if;
  if not exists (select 1 from public.requirements where service_id=target and name='Updated ID') then raise exception 'Updated document did not become visible'; end if;
  begin
    insert into public.checklist_progress (service_id,service_revision,answers)
    values (target,prior_rev,'{"firstTime":"first-time","category":"adult","visitor":"self","purpose":"general"}');
    raise exception 'Obsolete checklist revision was accepted';
  exception when insufficient_privilege then null;
  end;
  insert into public.checklist_progress (service_id,service_revision,answers)
  values (target,published_rev,'{"firstTime":"first-time","category":"adult","visitor":"self","purpose":"general"}');

  perform set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000003',true);
  if not public.delete_catalog_service(target,published_rev) then raise exception 'Admin could not delete service'; end if;
  if exists (select 1 from public.application_steps where service_id=target) then raise exception 'Service deletion left a guide behind'; end if;
  perform set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',true);
  if exists (select 1 from public.checklist_progress where service_id=target) then raise exception 'Service deletion left progress behind'; end if;
end $$;
reset role;
rollback;
