create or replace function public.gridline_owner_guard() returns trigger language plpgsql set search_path='' as $$
begin
if encode(sha256(convert_to(lower(coalesce(new.email,'')), 'UTF8')), 'hex') <> 'current_setting('gridline.owner_email_sha256')' then
raise exception 'Registration restricted' using errcode='42501';
end if;
return new;
end $$;
revoke execute on function public.gridline_owner_guard() from public,anon,authenticated;
create trigger gridline_registration before insert or update of email on auth.users for each row execute function public.gridline_owner_guard();