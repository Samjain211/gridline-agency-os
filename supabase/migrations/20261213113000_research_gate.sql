create or replace function public.gridline_lead_ready(d jsonb) returns boolean
language plpgsql stable set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Dhaka')::date; k text;
begin
foreach k in array array['City','Owner','Category','Contact','Phone','Activity','Offer','Fit','Verification','Checked','Signal date','Source','Owner source','Activity source'] loop
 if nullif(trim(d->>k),'') is null then return false; end if;
end loop;
return (d->>'City') ~ ', [A-Z]{2}$'
 and (d->>'Contact') ~ '^[^[:space:]@]+@[^[:space:]@]+[.][a-zA-Z]{2,}$'
 and regexp_replace(d->>'Phone','[^0-9]','','g') ~ '^1?[2-9][0-9]{9}$'
 and d->>'Source' like 'https://%' and d->>'Owner source' like 'https://%' and d->>'Activity source' like 'https://%'
 and (d->>'Checked')::date between today-14 and today
 and (d->>'Signal date')::date between today-60 and today
 and coalesce(d->>'Evidence','')='Pass';
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function public.gridline_lead_ready(jsonb) from public,anon;
grant execute on function public.gridline_lead_ready(jsonb) to authenticated;
create or replace function public.gridline_check_approval() returns trigger language plpgsql security invoker set search_path='' as $$
begin
if new.module='Leads' and new.status='Approved' then
 if tg_op='INSERT' or old.status not in ('Researched','Approved') or public.gridline_lead_ready(new.details) is not true then
 raise exception 'Research must pass before draft approval';
 end if;
 if exists (select from public.records where owner_id=new.owner_id and id<>new.id and module in ('Leads','Clients') and
 (lower(trim(details->>'Contact'))=lower(trim(new.details->>'Contact')) or
 right(regexp_replace(details->>'Phone','[^0-9]','','g'),10)=right(regexp_replace(new.details->>'Phone','[^0-9]','','g'),10) or
 (lower(trim(title))=lower(trim(new.title)) and lower(details->>'City')=lower(new.details->>'City')))) then
 raise exception 'Duplicate business or suppressed contact';
 end if;
end if;
return new;
end $$;
revoke all on function public.gridline_check_approval() from public,anon,authenticated;
create trigger gridline_check_approval before insert or update on public.records for each row execute function public.gridline_check_approval();