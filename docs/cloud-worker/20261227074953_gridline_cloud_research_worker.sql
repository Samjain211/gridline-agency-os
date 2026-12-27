create schema if not exists gridline_cloud;
revoke all on schema gridline_cloud from public, anon, authenticated;
create table public.gridline_cloud_candidates (
 id bigint generated always as identity primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 source text not null,
 source_url text not null,
 title text not null,
 published_at timestamptz not null,
 location_hint text,
 opportunity text not null,
 provisional_score smallint not null check (provisional_score between 0 and 100),
 review_status text not null default 'Needs verification' check (review_status in ('Needs verification','Qualified','Rejected','Contacted','Replied','Won','Archived')),
 notes text,
 follow_up_due timestamptz,
 discovered_at timestamptz not null default now(),
 unique(owner_id,source_url)
);
create table public.gridline_cloud_runs (
 id bigint generated always as identity primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 source text not null,
 run_at timestamptz not null default now(),
 status text not null check (status in ('completed','failed')),
 scanned integer not null default 0,
 added integer not null default 0,
 error_code text
);
alter table public.gridline_cloud_candidates enable row level security;
alter table public.gridline_cloud_runs enable row level security;
revoke all on public.gridline_cloud_candidates, public.gridline_cloud_runs from public, anon, authenticated;
grant select on public.gridline_cloud_candidates, public.gridline_cloud_runs to authenticated;
grant update (review_status,notes,follow_up_due) on public.gridline_cloud_candidates to authenticated;
create policy cloud_candidates_owner_read on public.gridline_cloud_candidates for select to authenticated using ((select auth.uid())=owner_id);
create policy cloud_candidates_owner_update on public.gridline_cloud_candidates for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create policy cloud_runs_owner_read on public.gridline_cloud_runs for select to authenticated using ((select auth.uid())=owner_id);
create index gridline_cloud_candidates_recent on public.gridline_cloud_candidates(owner_id,discovered_at desc);
create index gridline_cloud_runs_recent on public.gridline_cloud_runs(owner_id,run_at desc);
create function gridline_cloud.refresh() returns void
language plpgsql security invoker set search_path = '' as $worker$
declare
 v_owner uuid; v_owner_count integer; src record; item record;
 v_status integer; v_body text; v_doc xml;
 v_scanned integer; v_added integer; v_inserted integer;
 v_date timestamptz; v_link text; v_opportunity text;
begin
 if not pg_catalog.pg_try_advisory_xact_lock(7261249) then return; end if;
 select count(distinct owner_id), min(owner_id::text)::uuid into v_owner_count,v_owner from public.gridline_staff;
 if v_owner_count <> 1 or v_owner is null then raise exception 'Expected exactly one configured agency owner'; end if;
 for src in select * from (values
 ('We Work Remotely','https://weworkremotely.com/categories/remote-design-jobs.rss')
 ) as sources(name,url)
 loop
 begin
  v_scanned:=0; v_added:=0;
  select status,content into v_status,v_body from extensions.http_get(src.url);
  if v_status is distinct from 200 or v_body is null or octet_length(v_body)>2000000 or v_body ~* '<!DOCTYPE|<!ENTITY' then
   raise exception 'Feed rejected';
  end if;
  v_doc:=xmlparse(document v_body);
  for item in select * from xmltable('/rss/channel/item' passing v_doc columns
   title text path 'title', link text path 'link', pub_date text path 'pubDate',
   region text path 'region', country text path 'country', state text path 'state', job_type text path 'type') limit 150
  loop
   v_scanned:=v_scanned+1;
   if coalesce(item.job_type,'') !~* '^contract$'
     or coalesce(item.region,'') !~* 'anywhere in the world'
     or coalesce(item.title,'') !~* '(motion|graphic|brand|visual|creative|design|video|art director)'
     or coalesce(item.link,'') !~ '^https://(www\.)?weworkremotely\.com/'
     then continue; end if;
   if nullif(trim(item.country),'') is not null and item.country !~* '^(US|USA|United States|United States of America|UK|United Kingdom|GB|Canada|CA|Australia|AU)$' then continue; end if;
   begin v_date:=item.pub_date::timestamptz; exception when others then continue; end;
   if v_date is null or v_date<now()-interval '30 days' or v_date>now()+interval '1 day' then continue; end if;
   v_link:=split_part(item.link,'?',1);
   v_opportunity:=case when item.title ~* '(motion|video)' then 'Motion graphics / video production'
     when item.title ~* '(brand|graphic|visual)' then 'Brand identity / graphic design'
     else 'Creative design; verify project scope' end;
   insert into public.gridline_cloud_candidates(owner_id,source,source_url,title,published_at,location_hint,opportunity,provisional_score)
   values (v_owner,src.name,v_link,left(item.title,500),v_date,nullif(concat_ws(', ',nullif(item.country,''),nullif(item.state,''),nullif(item.region,'')),''),v_opportunity,60)
   on conflict(owner_id,source_url) do nothing;
   get diagnostics v_inserted=row_count; v_added:=v_added+v_inserted;
  end loop;
  insert into public.gridline_cloud_runs(owner_id,source,status,scanned,added) values(v_owner,src.name,'completed',v_scanned,v_added);
 exception when others then
  insert into public.gridline_cloud_runs(owner_id,source,status,error_code) values(v_owner,src.name,'failed',sqlstate);
 end;
 end loop;
end;
$worker$;
revoke execute on function gridline_cloud.refresh() from public,anon,authenticated;