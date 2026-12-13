begin;
select set_config('request.jwt.claim.sub',(select id from auth.users where email_confirmed_at is not null limit 1)::text,true);
set local role authenticated;
insert into public.records(title,module,status,details) values('Gridline QA 97f013','Leads','Researched','{"Contact":"fixture@example.invalid"}');
do $$ declare i int;begin
for i in 1..2 loop
update public.records set status='Approved' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Review' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Contacted' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Qualified' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Proposal' where module='Sales CRM' and title='Gridline QA 97f013';
update public.records set status='Won' where module='Sales CRM' and title='Gridline QA 97f013';
end loop;end $$;
select module,status,count(*),bool_or(details ? 'FirstContacted' and details ? 'FirstResearched') as tracked from public.records where title like '%Gridline QA 97f013' group by module,status;
rollback;