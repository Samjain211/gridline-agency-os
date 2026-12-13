create function public.gridline_stage_dates() returns trigger language plpgsql set search_path='' as $$
declare k text; prior jsonb:='{}';
begin
if new.module='Leads' then
 if tg_op='UPDATE' then prior:=old.details; end if;
 foreach k in array array['Researched','Contacted'] loop
 new.details:=new.details-('First'||k);
 if prior ? ('First'||k) then
 new.details:=new.details||jsonb_build_object('First'||k,prior->>('First'||k));
 elsif new.status=k then
 new.details:=new.details||jsonb_build_object('First'||k,to_char(now() at time zone 'Asia/Dhaka','YYYY-MM-DD'));
 end if;
 end loop;
end if;
return new;
end $$;
revoke all on function public.gridline_stage_dates() from public,anon,authenticated;
create trigger gridline_stage_dates before insert or update on public.records for each row execute function public.gridline_stage_dates();