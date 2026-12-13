create unique index gridline_single_handoff on public.records(owner_id,module,(details->>'Origin')) where details ? 'Origin';
create or replace function public.gridline_handoff() returns trigger language plpgsql security invoker set search_path='' as $$
declare client_name text; parent text; contact text;
begin
if tg_op='UPDATE' and old.status=new.status then return new; end if;
if new.module='Leads' and new.status='Qualified' then
insert into public.records(owner_id,module,title,status,notes,details)
values(new.owner_id,'Sales CRM',new.title,'Discovery',new.notes,jsonb_build_object('Client',new.title,'Contact',new.details->>'Contact','Origin',new.id::text,'Follow-up',new.details->>'Follow-up')) on conflict do nothing;
elsif new.module='Sales CRM' and new.status='Won' then
client_name:=left(coalesce(nullif(trim(new.details->>'Client'),''),new.title),200);
parent:=new.id::text;
contact:=coalesce(new.details->>'Contact','');
insert into public.records(owner_id,module,title,status,details)
select new.owner_id,'Clients',client_name,'Active',jsonb_build_object('Contact',contact,'Origin',parent)
where not exists(select from public.records where owner_id=new.owner_id and module='Clients' and lower(trim(title))=lower(client_name)) on conflict do nothing;
insert into public.records(owner_id,module,title,status,notes,details)
values(new.owner_id,'Projects',left('Kickoff · '||new.title,200),'Brief','Confirm scope, budget, deadlines, assets and approval contact before production.',jsonb_build_object('Client',client_name,'Origin',parent,'Assigned to','Sam')) on conflict do nothing;
end if;
return new;
end $$;
revoke all on function public.gridline_handoff() from public,anon,authenticated;
create trigger gridline_handoff after insert or update of status on public.records for each row execute function public.gridline_handoff();