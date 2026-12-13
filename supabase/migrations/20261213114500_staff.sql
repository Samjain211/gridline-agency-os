create table public.gridline_staff(
 owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
 role_name text, paused boolean not null default false, cadence text not null,
 primary key(owner_id,role_name));
create table public.gridline_jobs(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null default auth.uid(),role_name text not null,
 task text not null check(length(trim(task)) between 1 and 600),
 state text not null default 'Queued' check(state in ('Queued','Running','Done','Blocked','Failed','Cancelled')),
 result text not null default '' check(length(result)<=2000),attempts int not null default 0,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(owner_id,role_name) references public.gridline_staff on delete cascade);
create index gridline_job_time on public.gridline_jobs(owner_id,updated_at desc);
create unique index gridline_one_active on public.gridline_jobs(owner_id,role_name) where state='Running';
alter table public.gridline_staff enable row level security;
alter table public.gridline_jobs enable row level security;
revoke all on public.gridline_jobs,public.gridline_staff from anon,public,authenticated;
grant select,update(paused) on public.gridline_staff to authenticated;
grant select,insert(role_name,task),update(state) on public.gridline_jobs to authenticated;
create policy staff_read on public.gridline_staff for select to authenticated using(owner_id=(select auth.uid()));
create policy staff_switch on public.gridline_staff for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy job_read on public.gridline_jobs for select to authenticated using(owner_id=(select auth.uid()));
create policy job_add on public.gridline_jobs for insert to authenticated with check(owner_id=(select auth.uid()) and state='Queued');
create policy job_cancel on public.gridline_jobs for update to authenticated using(owner_id=(select auth.uid()) and state='Queued') with check(owner_id=(select auth.uid()) and state='Cancelled');
insert into public.gridline_staff(owner_id,role_name,cadence) values ((select id from auth.users where email_confirmed_at is not null),'Agency Manager','Hourly'),((select id from auth.users where email_confirmed_at is not null),'Lead Hunter','Every 2 hours'),((select id from auth.users where email_confirmed_at is not null),'Research Analyst','Every 2 hours'),((select id from auth.users where email_confirmed_at is not null),'Sales Executive','Every 3 hours'),((select id from auth.users where email_confirmed_at is not null),'Client Servicing','Hourly'),((select id from auth.users where email_confirmed_at is not null),'Creative Strategist','Twice daily'),((select id from auth.users where email_confirmed_at is not null),'Operations Executive','Every 3 hours'),((select id from auth.users where email_confirmed_at is not null),'Growth Advisor','Daily at 19:00');
create function public.gridline_job_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now();return new;end $$;
revoke execute on function public.gridline_job_touch() from public,anon,authenticated;
create trigger job_touch before update on public.gridline_jobs for each row execute function public.gridline_job_touch();
create function public.gridline_start(uid uuid,worker text) returns setof public.gridline_jobs language plpgsql security invoker set search_path='' as $$
declare jid uuid;
begin
perform 1 from public.gridline_staff where owner_id=uid and role_name=worker and not paused for update skip locked;
if not found then return; end if;
update public.gridline_jobs set state='Blocked',result='No completion reported in 45 minutes. Check side effects before retrying.' where owner_id=uid and role_name=worker and state='Running' and updated_at<now()-interval '45 minutes';
if exists(select from public.gridline_jobs where owner_id=uid and role_name=worker and state='Running') then return;end if;
select id into jid from public.gridline_jobs where owner_id=uid and role_name=worker and (state='Queued' or (state='Failed' and attempts<2)) order by created_at limit 1 for update;
if jid is null then insert into public.gridline_jobs(owner_id,role_name,task) values(uid,worker,'Scheduled role check') returning id into jid;end if;
return query update public.gridline_jobs set state='Running',attempts=attempts+1,result='Started' where id=jid returning *;
end $$;
revoke all on function public.gridline_start(uuid,text) from public,anon,authenticated;
alter publication supabase_realtime add table public.gridline_staff,public.gridline_jobs;