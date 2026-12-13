alter table public.records add column details jsonb not null default '{}' check(jsonb_typeof(details)='object');
create index records_owner_created on public.records(owner_id,created_at desc,id);
revoke all on public.records from anon, public;
revoke truncate, references, trigger on public.records from authenticated;
grant select, insert, update, delete on public.records to authenticated;