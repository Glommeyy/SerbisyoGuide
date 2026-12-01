begin;
-- Rename the placeholder barangay after securing a partner. These records are illustrative.
insert into public.barangays(id,name,city) values ('10000000-0000-4000-8000-000000000001','Pilot barangay (to be confirmed)','Panabo City') on conflict (id) do nothing;
with added as (
  insert into public.services(id,barangay_id,name,description,eligibility,published,demo)
  values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Barangay Clearance','Prepare a clearance request for employment, personal records, and other transactions.','Confirm eligibility and requirements with your barangay.',true,true)
  on conflict (id) do nothing returning id
), docs as (
  insert into public.requirements(service_id,position,name,note,applies_when)
  select id, item.position, item.name, item.note, item.rule from added cross join (values
    (1,'Valid identification document','Confirm accepted IDs and photocopy requirements.','always'),
    (2,'Proof of residency, if required','Ask which proof your barangay accepts.','always'),
    (3,'Barangay clearance application form','Confirm whether the form is available at the barangay hall.','always'),
    (4,'Confirm first-time applicant verification','Ask whether a residency check or other evidence is needed.','first-time'),
    (5,'Confirm documents for a minor applicant','Ask about proof of age, guardian identification, and consent.','minor'),
    (6,'Confirm representative authorization','Ask whether a representative can apply and what they must bring.','representative'),
    (7,'Confirm previous certificate or reference','Ask if a prior copy is needed for a repeat request.','repeat'),
    (8,'Confirm employer instructions','Ask about the required format, purpose, or issue date.','employment'),
    (9,'Confirm school instructions','Ask if enrollment details or a request letter are needed.','school')
  ) as item(position,name,note,rule)
)
insert into public.application_steps(service_id,position,instruction)
select id, item.position, item.instruction from added cross join (values
  (1,'Ask the barangay desk for the clearance application form.'),
  (2,'Present your requirements for staff verification.'),
  (3,'Confirm applicable fees and official receipt instructions.'),
  (4,'Follow the advised clearance release process.')
) as item(position,instruction);
with added as (
  insert into public.services(id,barangay_id,name,description,eligibility,published,demo)
  values ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Certificate of Residency','Get ready to request a document certifying your residency in the barangay.','Confirm eligibility and requirements with your barangay.',true,true)
  on conflict (id) do nothing returning id
), docs as (
  insert into public.requirements(service_id,position,name,note,applies_when)
  select id, item.position, item.name, item.note, item.rule from added cross join (values
    (1,'Valid identification document','Confirm accepted identification with the barangay.','always'),
    (2,'Proof of current address','Confirm accepted evidence and any minimum residency period.','always'),
    (3,'Certificate of residency request form','Ask where to obtain the official form.','always'),
    (4,'Confirm first-time applicant verification','Ask whether a residency check or other evidence is needed.','first-time'),
    (5,'Confirm documents for a minor applicant','Ask about proof of age, guardian identification, and consent.','minor'),
    (6,'Confirm representative authorization','Ask whether a representative can apply and what they must bring.','representative'),
    (7,'Confirm previous certificate or reference','Ask if a prior copy is needed for a repeat request.','repeat'),
    (8,'Confirm employer instructions','Ask about the required format, purpose, or issue date.','employment'),
    (9,'Confirm school instructions','Ask if enrollment details or a request letter are needed.','school'),
    (10,'Confirm address-verification instructions','Ask which proof of address the requesting institution accepts.','address')
  ) as item(position,name,note,rule)
)
insert into public.application_steps(service_id,position,instruction)
select id, item.position, item.instruction from added cross join (values
  (1,'Confirm residency eligibility and accepted address documents.'),
  (2,'Complete the official residency request form.'),
  (3,'Present your documents for address verification.'),
  (4,'Confirm any fees and certificate release instructions.')
) as item(position,instruction);
with added as (
  insert into public.services(id,barangay_id,name,description,eligibility,published,demo)
  values ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','Certificate of Indigency','Prepare for a certification request supporting an application for assistance.','Confirm eligibility and requirements with your barangay.',true,true)
  on conflict (id) do nothing returning id
), docs as (
  insert into public.requirements(service_id,position,name,note,applies_when)
  select id, item.position, item.name, item.note, item.rule from added cross join (values
    (1,'Valid identification document','Ask which IDs are accepted.','always'),
    (2,'Proof of residency, if required','Confirm acceptable proof with the barangay.','always'),
    (3,'Certificate of indigency request form','Confirm eligibility criteria and any assessment or interview.','always'),
    (4,'Confirm first-time applicant verification','Ask whether a residency check or other evidence is needed.','first-time'),
    (5,'Confirm documents for a minor applicant','Ask about proof of age, guardian identification, and consent.','minor'),
    (6,'Confirm representative authorization','Ask whether a representative can apply and what they must bring.','representative'),
    (7,'Confirm previous certificate or reference','Ask if a prior copy is needed for a repeat request.','repeat'),
    (8,'Confirm employer instructions','Ask about the required format, purpose, or issue date.','employment'),
    (9,'Confirm school instructions','Ask if enrollment details or a request letter are needed.','school'),
    (10,'Confirm medical assistance documentation','Ask the receiving institution about any referrals or supporting documents.','medical'),
    (11,'Confirm educational assistance documentation','Ask the receiving institution about supporting documents.','education')
  ) as item(position,name,note,rule)
)
insert into public.application_steps(service_id,position,instruction)
select id, item.position, item.instruction from added cross join (values
  (1,'Explain the assistance purpose to the barangay staff.'),
  (2,'Complete the request form and any eligibility assessment.'),
  (3,'Present supporting documents for verification.'),
  (4,'Follow the certificate release instructions provided by staff.')
) as item(position,instruction);
commit;
