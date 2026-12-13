begin;
select set_config('request.jwt.claim.sub',(select id from auth.users where email_confirmed_at is not null limit 1)::text,true);
set local role authenticated;
insert into public.records(title,module,status,details) values('Gridline QA 97f013','Leads','Researched','{"Contact":"fixture@example.invalid","Phone":"2025550105","City":"Test, TX","Category":"Test","Owner":"Fixture","Source":"https://example.invalid","Owner source":"https://example.invalid","Activity source":"https://example.invalid","Activity":"QA","Fit":"QA","Offer":"QA","Verification":"QA","Evidence":"Pass"}'::jsonb || jsonb_build_object('Checked',(now() at time zone 'Asia/Dhaka')::date,'Signal date',(now() at time zone 'Asia/Dhaka')::date));
do $$ declare i int;begin
begin
 update public.records set status='Approved', details=details||'{"Signal date":"2001-01-01"}' where module='Leads' and title='Gridline QA 97f013';
 raise exception 'stale approved';
exception when raise_exception then if sqlerrm <> 'Research must pass before draft approval' then raise; end if; end;
begin
 insert into public.records(title,module,status,details) values('Duplicate QA','Leads','Do not contact','{"Contact":"fixture@example.invalid"}');
 update public.records set status='Approved' where module='Leads' and title='Gridline QA 97f013';
 raise exception 'duplicate approved';
exception when raise_exception then if sqlerrm <> 'Duplicate business or suppressed contact' then raise; end if; end;

update public.records set status='Researched' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Approved' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Review' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Contacted' where module='Leads' and title='Gridline QA 97f013';
for i in 1..2 loop
update public.records set status='Contacted' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Qualified' where module='Leads' and title='Gridline QA 97f013';
update public.records set status='Proposal' where module='Sales CRM' and title='Gridline QA 97f013';
update public.records set status='Won' where module='Sales CRM' and title='Gridline QA 97f013';
end loop;end $$;
select module,status,count(*),bool_or(details ? 'FirstContacted' and details ? 'FirstResearched') as tracked from public.records where title like '%Gridline QA 97f013' group by module,status;
rollback;