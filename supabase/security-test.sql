begin;
-- Only this uncommitted transaction can use these fixture accounts.
create or replace function public.gridline_owner_guard() returns trigger language plpgsql set search_path='' as $fixture$
begin
if new.id not in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222') then
raise exception 'Registration restricted' using errcode='42501';
end if;
return new;
end $fixture$;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
set local role authenticated;
set local request.jwt.claim.sub='11111111-1111-4111-8111-111111111111';
insert into public.records(module,title) values ('Leads','Isolation');
do $$ begin
update public.records set title='Private'; if not found then raise exception 'owner update'; end if;
begin update public.records set owner_id='22222222-2222-4222-8222-222222222222';raise exception 'transfer';exception when insufficient_privilege then null;end;
end $$;
set local request.jwt.claim.sub='22222222-2222-4222-8222-222222222222';
do $$ begin
if exists(select from public.records) then raise exception 'read';end if;
update public.records set title='Other';if found then raise exception 'update';end if;
delete from public.records;if found then raise exception 'delete';end if;
begin insert into public.records(owner_id,module,title) values ('11111111-1111-4111-8111-111111111111','Leads','Forgery');raise exception 'spoof';exception when insufficient_privilege then null;end;
end $$;
set local request.jwt.claim.sub='11111111-1111-4111-8111-111111111111';
do $$ begin delete from public.records where title='Private';if not found then raise exception 'owner delete';end if;
if has_table_privilege('anon','public.records','select,insert,update,delete,truncate') then raise exception 'anon';end if;end $$;
select 'passed' as isolation;
rollback;