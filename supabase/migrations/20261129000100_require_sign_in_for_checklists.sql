alter policy "Read visible requirements" on public.requirements to authenticated;
alter policy "Read visible steps" on public.application_steps to authenticated;

revoke select on public.services from anon;
grant select (id, barangay_id, name, description, demo, published) on public.services to anon;
