-- Run in a new Supabase project. All records are isolated by authenticated owner.
create table public.records (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 module text not null check (module in ('Leads','Sales CRM','Projects','Clients','Calendar','Finance','Automations')),
 title text not null check (char_length(title) between 1 and 200),
 notes text not null default '',
 status text not null default 'Pending',
 created_at timestamptz not null default now()
);
alter table public.records enable row level security;
create policy owner_select on public.records for select to authenticated using (owner_id=auth.uid());
create policy owner_insert on public.records for insert to authenticated with check (owner_id=auth.uid());
create policy owner_update on public.records for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy owner_delete on public.records for delete to authenticated using (owner_id=auth.uid());
