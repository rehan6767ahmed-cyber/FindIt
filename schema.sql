begin;
create table public.reports (
 id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users on delete cascade,
 type text not null check(type in ('lost','found')), stage text not null default 'open' check(stage in ('open','matched','claimed','returned','closed')),
 name text not null check(length(trim(name)) between 1 and 80), category text not null,
 description text not null check(length(trim(description)) between 1 and 1200), location text not null check(length(trim(location)) between 1 and 120),
 date date not null, image text not null default '' check(length(image)<2000000 and (image='' or image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')),
 created_at timestamptz not null default now()
);
create table public.threads (
 id uuid primary key default gen_random_uuid(), report_id uuid not null references public.reports on delete cascade,
 starter uuid not null default auth.uid() references auth.users on delete cascade, unique(report_id,starter)
);
create table public.messages (
 id bigint generated always as identity primary key, thread_id uuid not null references public.threads on delete cascade,
 sender uuid not null default auth.uid() references auth.users on delete cascade,
 body text not null check(length(trim(body)) between 1 and 2000), created_at timestamptz not null default now()
);
create index on public.reports(created_at desc,id);
create index on public.messages(thread_id,id);
alter table public.reports enable row level security;
alter table public.threads enable row level security;
alter table public.messages enable row level security;
revoke all on public.reports,public.threads,public.messages from public,anon,authenticated;
grant select on public.reports to anon,authenticated;
grant insert(type,name,category,description,location,date,image),update(stage) on public.reports to authenticated;
grant select on public.threads,public.messages to authenticated;
grant insert(report_id) on public.threads to authenticated;
grant insert(thread_id,body) on public.messages to authenticated;
create policy public_reports on public.reports for select to anon,authenticated using (true);
create policy own_report_insert on public.reports for insert to authenticated with check(owner=(select auth.uid()));
create policy own_report_update on public.reports for update to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy thread_read on public.threads for select to authenticated using(starter=(select auth.uid()) or exists(select 1 from public.reports r where r.id=report_id and r.owner=(select auth.uid())));
create policy thread_create on public.threads for insert to authenticated with check(starter=(select auth.uid()) and exists(select 1 from public.reports r where r.id=report_id and r.owner<>(select auth.uid())));
create policy message_read on public.messages for select to authenticated using(exists(select 1 from public.threads t where t.id=thread_id));
create policy message_send on public.messages for insert to authenticated with check(sender=(select auth.uid()) and exists(select 1 from public.threads t where t.id=thread_id));
create function public.platform_stats() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('total',count(*),'active',count(*) filter(where stage in ('open','matched','claimed')),'returned',count(*) filter(where stage='returned'),'members',(select count(*) from auth.users where email_confirmed_at is not null)) from public.reports;
$$;
revoke all on function public.platform_stats() from public;
grant execute on function public.platform_stats() to anon,authenticated;
commit;
