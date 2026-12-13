begin;
do $$ declare u uuid:=(select id from auth.users where email_confirmed_at is not null limit 1); j uuid; begin
select id into j from public.gridline_start(u,'Agency Manager');
if j is null or exists(select from public.gridline_start(u,'Agency Manager')) then raise exception 'lock';end if;
update public.gridline_jobs set state='Failed' where id=j;
if not exists(select from public.gridline_start(u,'Agency Manager') where id=j and attempts=2) then raise exception 'retry';end if;
update public.gridline_jobs set state='Done' where id=j;
update public.gridline_staff set paused=true where owner_id=u and role_name='Agency Manager';
if exists(select from public.gridline_start(u,'Agency Manager')) then raise exception 'pause';end if;
end $$;
select set_config('request.jwt.claim.sub',(select id from auth.users where email_confirmed_at is not null limit 1)::text,true);
set local role authenticated;
insert into public.gridline_jobs(role_name,task) values('Operations Executive','QA temporary');
update public.gridline_jobs set state='Cancelled' where task='QA temporary';
do $$ begin if not exists(select from public.gridline_jobs where task='QA temporary' and state='Cancelled') then raise exception 'cancel';end if;end $$;
set local request.jwt.claim.sub='22222222-2222-4222-8222-222222222222';
select count(*) as other_jobs,(select count(*) from public.gridline_staff) as other_roles,has_function_privilege('authenticated','public.gridline_start(uuid,text)','execute') as can_fake_start from public.gridline_jobs;
rollback;