-- Berlin Apartment Finder: tables and access rules.
-- Everything is closed by default. Row level security decides who sees what.

create schema if not exists private;

-- ---------- accounts ----------
-- Only people on this list can register. Add the owner's row by hand (see README).
create table public.invites (
  email text primary key check (email = lower(email)),
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  is_owner boolean not null default false,
  lang text not null default 'en' check (lang in ('en','de')),
  name text not null default '' check (length(name) <= 120),
  phone text not null default '' check (length(phone) <= 40),
  people int check (people between 1 and 20),
  income int check (income between 0 and 100000),
  wbs text not null default '' check (wbs in ('','100','140','160','180','220')),
  message text not null default '' check (length(message) <= 4000),
  member_of text[] not null default '{}',
  created_at timestamptz not null default now()
);

create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  select * into i from public.invites where email = lower(new.email);
  if not found then raise exception 'not invited'; end if;
  insert into public.profiles (id, email, is_owner) values (new.id, lower(new.email), i.is_owner);
  return new;
end $$;
create trigger new_user after insert on auth.users for each row execute function private.new_user();

-- A person whose invitation is removed loses access at once.
create function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.invites i on i.email = p.email where p.id = (select auth.uid()))
$$;
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.invites i on i.email = p.email where p.id = (select auth.uid()) and p.is_owner)
$$;

-- ---------- landlords and flats ----------
create table public.landlords (
  id text primary key,
  name text not null,
  type text not null check (type in ('coop','state','priv')),
  source_url text not null,
  message_limit int,
  enabled boolean not null default false,
  every_minutes int not null default 15 check (every_minutes >= 10),
  last_check timestamptz
);

create table public.flats (
  id bigint generated always as identity primary key,
  landlord_id text not null references public.landlords,
  ext_id text not null,
  url text not null check (url like 'https://%'),
  plz text check (plz ~ '^1[0-4][0-9]{3}$'),
  district smallint check (district between 0 and 11),
  rooms numeric(4,1), size numeric(7,2),
  cold numeric(8,2), service numeric(8,2), heating numeric(8,2), warm numeric(8,2),
  sqm numeric(8,2) generated always as (case when size > 0 then round(cold / size, 2) end) stored,
  floor smallint, floors smallint, year smallint, energy numeric(6,1), shares numeric(8,2),
  free_from date,
  features text[] not null default '{}',
  wbs_needed boolean not null default false,
  wbs text[] not null default '{}',
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  gone_at timestamptz,
  unique (landlord_id, ext_id)
);
create index on public.flats (first_seen desc) where gone_at is null;

create table public.checks (
  id bigint generated always as identity primary key,
  landlord_id text not null references public.landlords,
  at timestamptz not null default now(),
  found int not null default 0,
  added int not null default 0,
  error text
);

-- ---------- per person ----------
create table public.alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null check (length(name) between 1 and 80),
  filter jsonb not null check (length(filter::text) <= 5000),
  is_on boolean not null default true,
  freq text not null default 'now' check (freq in ('now','day')),
  last_sent timestamptz,
  created_at timestamptz not null default now()
);
create table public.alert_sends (
  user_id uuid not null references public.profiles on delete cascade,
  flat_id bigint not null references public.flats on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (user_id, flat_id)
);
create table public.applications (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  flat_id bigint not null references public.flats on delete cascade,
  status smallint not null default 0 check (status between 0 and 5),
  note text not null default '' check (length(note) <= 2000),
  created_at timestamptz not null default now(),
  primary key (user_id, flat_id)
);
create table public.marks (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  flat_id bigint not null references public.flats on delete cascade,
  kind text not null check (kind in ('saved','hidden')),
  primary key (user_id, flat_id, kind)
);

-- ---------- Google Maps limit ----------
-- Google counts days and months in Pacific time. 300 a day is at most 9,300 a month,
-- which stays below the 10,000 free map loads.
create table public.map_loads (day date primary key, loads int not null default 0);

create function public.claim_map_load() returns boolean
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'America/Los_Angeles')::date; ok boolean; m int;
begin
  if not private.is_member() then return false; end if;
  perform pg_advisory_xact_lock(7201);
  select coalesce(sum(loads), 0) into m from public.map_loads where day >= date_trunc('month', d)::date;
  if m >= 9300 then return false; end if;
  insert into public.map_loads as x (day, loads) values (d, 1)
    on conflict (day) do update set loads = x.loads + 1 where x.loads < 300
    returning true into ok;
  return coalesce(ok, false);
end $$;

-- ---------- access rules ----------
alter table public.invites enable row level security;
alter table public.profiles enable row level security;
alter table public.landlords enable row level security;
alter table public.flats enable row level security;
alter table public.checks enable row level security;
alter table public.alerts enable row level security;
alter table public.alert_sends enable row level security;
alter table public.applications enable row level security;
alter table public.marks enable row level security;
alter table public.map_loads enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.is_member(), private.is_owner() to authenticated;
grant execute on function public.claim_map_load() to authenticated;

grant select, insert, delete on public.invites to authenticated;
grant select on public.profiles, public.landlords, public.flats, public.checks to authenticated;
-- email and is_owner cannot be changed by the person.
grant update (lang, name, phone, people, income, wbs, message, member_of) on public.profiles to authenticated;
grant select, delete on public.alerts to authenticated;
grant insert (name, filter, is_on, freq), update (name, filter, is_on, freq) on public.alerts to authenticated;
grant select, delete on public.applications to authenticated;
grant insert (flat_id, status, note), update (status, note) on public.applications to authenticated;
grant select, delete on public.marks to authenticated;
grant insert (flat_id, kind) on public.marks to authenticated;

create policy "owner sees invites" on public.invites for select to authenticated using (private.is_owner());
create policy "owner invites" on public.invites for insert to authenticated with check (private.is_owner() and not is_owner);
create policy "owner removes invites" on public.invites for delete to authenticated using (private.is_owner() and not is_owner);
create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "change own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "members see landlords" on public.landlords for select to authenticated using ((select private.is_member()));
create policy "members see flats" on public.flats for select to authenticated using ((select private.is_member()));
create policy "owner sees checks" on public.checks for select to authenticated using ((select private.is_owner()));
create policy "own alerts" on public.alerts for all to authenticated using (user_id = (select auth.uid()) and (select private.is_member())) with check (user_id = (select auth.uid()) and (select private.is_member()));
create policy "own applications" on public.applications for all to authenticated using (user_id = (select auth.uid()) and (select private.is_member())) with check (user_id = (select auth.uid()) and (select private.is_member()));
create policy "own marks" on public.marks for all to authenticated using (user_id = (select auth.uid()) and (select private.is_member())) with check (user_id = (select auth.uid()) and (select private.is_member()));

-- The scheduled functions use the service role, which bypasses row level security.
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

-- ---------- landlords, all switched off ----------
-- gewobag: approved by the owner, waits for a test on the real pages.
-- degewo: its terms ban automated queries, so it stays off without written permission.
insert into public.landlords (id, name, type, source_url, message_limit) values
  ('gewobag', 'Gewobag', 'state', 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/?objekttyp%5B%5D=wohnung&sort-by=recent', null),
  ('degewo', 'degewo', 'state', 'https://www.degewo.de/immosuche', 255);
