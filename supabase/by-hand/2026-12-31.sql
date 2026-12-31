-- Database update of 31 December 2026, for the Supabase SQL Editor. Run it once. All or nothing.
begin;
-- Contact form: anyone may send a message, only the owner can read them.
create table public.messages (
  id bigint generated always as identity primary key,
  role text not null check (role in ('landlord','user')),
  topic text not null,
  name text not null default '' check (length(name) <= 120),
  org text not null default '' check (length(org) <= 160),
  email text not null default '' check (length(email) <= 200),
  body text not null check (length(body) between 10 and 4000),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  check (role = 'landlord' and topic in ('list','consent','object','other') or role = 'user' and topic in ('feature','bug','question','other'))
);
alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select, delete, update (done_at) on public.messages to authenticated;
create policy "owner reads messages" on public.messages for select to authenticated using ((select private.is_owner()));
create policy "owner marks messages" on public.messages for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner deletes messages" on public.messages for delete to authenticated using ((select private.is_owner()));

-- Spam limit. The IP address itself is never stored, only a salted hash, for one day.
create table private.message_salt (salt text not null);
insert into private.message_salt values (gen_random_uuid()::text || gen_random_uuid()::text);
create table private.message_tries (sender text not null, at timestamptz not null default now());

create function public.send_message(role text, topic text, name text, org text, email text, body text, website text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare ip text := nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip'; s text;
begin
  -- "website" is invisible to people. Only programs fill it in.
  if coalesce(website, '') <> '' then return; end if;
  if send_message.role = 'landlord' and coalesce(send_message.email, '') = '' then raise exception 'email needed'; end if;
  if coalesce(send_message.email, '') !~ '^([^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+)?$' then raise exception 'email invalid'; end if;
  perform pg_advisory_xact_lock(7202);
  delete from private.message_tries t where t.at < now() - interval '1 day';
  select encode(sha256(convert_to(m.salt || coalesce(ip, 'unknown'), 'UTF8')), 'hex') into s from private.message_salt m;
  if (select count(*) from private.message_tries t where t.sender = s) >= 5 or (select count(*) from private.message_tries) >= 50 then raise exception 'too many messages'; end if;
  insert into private.message_tries (sender) values (s);
  insert into public.messages (role, topic, name, org, email, body)
    values (send_message.role, send_message.topic, trim(coalesce(send_message.name, '')), trim(coalesce(send_message.org, '')), trim(coalesce(send_message.email, '')), trim(send_message.body));
end $$;
revoke execute on function public.send_message(text, text, text, text, text, text, text) from public;
grant execute on function public.send_message(text, text, text, text, text, text, text) to anon, authenticated;

-- Removes the hashes every hour, also when no new message arrives.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('forget-message-senders', '7 * * * *', $c$delete from private.message_tries where at < now() - interval '1 day'$c$);
  end if;
end $$;

-- Left over from testing the landlord pages by hand.
drop table if exists private.probe;
drop function if exists private.txt(text);
-- Notifications on phones and laptops, wishes, last visit, and flats shared between accounts.
alter table public.profiles
  add column wishes jsonb not null default '{}' check (jsonb_typeof(wishes) = 'object' and length(wishes::text) <= 1000),
  add column visit_at timestamptz,
  add column visit_before timestamptz;
grant update (wishes, visit_at, visit_before) on public.profiles to authenticated;
alter table public.alerts add column last_pushed timestamptz;

-- ---------- notifications ----------
create table public.push_devices (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 20 and 30),
  greeted boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.push_sends (
  user_id uuid not null references public.profiles on delete cascade,
  flat_id bigint not null references public.flats on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (user_id, flat_id)
);
-- The key that signs notifications. The function makes it once. Only the function can read the private half.
create table private.push_key (one boolean primary key default true check (one), key jsonb not null);
create function public.push_key() returns jsonb language sql stable security definer set search_path = '' as $$ select key from private.push_key $$;
create function public.set_push_key(given jsonb) returns void language sql security definer set search_path = '' as $$ insert into private.push_key (key) values (given) on conflict do nothing $$;
create function public.push_public_key() returns text language sql stable security definer set search_path = '' as $$ select key ->> 'public' from private.push_key where private.is_member() $$;
-- A device belongs to whoever turned notifications on there last.
create function public.add_push_device(endpoint text, p256dh text, auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member() then raise exception 'not allowed'; end if;
  delete from public.push_devices d where d.endpoint = add_push_device.endpoint;
  if (select count(*) from public.push_devices d where d.user_id = (select auth.uid())) >= 10 then raise exception 'too many devices'; end if;
  insert into public.push_devices (user_id, endpoint, p256dh, auth) values ((select auth.uid()), add_push_device.endpoint, add_push_device.p256dh, add_push_device.auth);
end $$;

-- ---------- sharing ----------
create table public.shares (
  id bigint generated always as identity primary key,
  from_id uuid not null default auth.uid() references public.profiles on delete cascade,
  from_name text not null,
  to_id uuid not null references public.profiles on delete cascade,
  flat_id bigint not null references public.flats on delete cascade,
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  notified_at timestamptz,
  unique (from_id, to_id, flat_id),
  check (from_id <> to_id)
);
create function private.shown_name(p public.profiles) returns text language sql immutable set search_path = '' as $$ select coalesce(nullif(trim(p.name), ''), split_part(p.email, '@', 1)) $$;
-- The other people on this site, by name only.
create function public.people() returns table (id uuid, name text) language sql stable security definer set search_path = '' as $$
  select p.id, private.shown_name(p) from public.profiles p join public.invites i on i.email = p.email where private.is_member() and p.id <> (select auth.uid()) order by 2
$$;
-- The sender's name comes from the account, so nobody can write under another name.
create function private.share_name() returns trigger language plpgsql security definer set search_path = '' as $$
begin select private.shown_name(p) into new.from_name from public.profiles p where p.id = new.from_id; return new; end $$;
create trigger share_name before insert on public.shares for each row execute function private.share_name();

-- ---------- access rules ----------
alter table public.push_devices enable row level security;
alter table public.push_sends enable row level security;
alter table public.shares enable row level security;
alter table private.push_key enable row level security;
revoke all on public.push_devices, public.push_sends, public.shares from anon, authenticated;
revoke execute on function public.push_key(), public.set_push_key(jsonb), public.push_public_key(), public.add_push_device(text, text, text), public.people(), private.shown_name(public.profiles), private.share_name() from public, anon, authenticated;
grant execute on function public.push_key(), public.set_push_key(jsonb) to service_role;
grant execute on function public.push_public_key(), public.add_push_device(text, text, text), public.people() to authenticated;
grant select, delete on public.push_devices, public.shares to authenticated;
grant insert (to_id, flat_id, note), update (seen_at) on public.shares to authenticated;
grant all on public.push_devices, public.push_sends, public.shares to service_role;
grant usage on all sequences in schema public to service_role;
create policy "own devices" on public.push_devices for select to authenticated using (user_id = (select auth.uid()));
create policy "remove own devices" on public.push_devices for delete to authenticated using (user_id = (select auth.uid()));
create policy "see own shares" on public.shares for select to authenticated using ((select private.is_member()) and (select auth.uid()) in (from_id, to_id));
create policy "share as yourself" on public.shares for insert to authenticated with check ((select private.is_member()) and from_id = (select auth.uid()));
create policy "mark received shares" on public.shares for update to authenticated using ((select private.is_member()) and to_id = (select auth.uid())) with check (to_id = (select auth.uid()));
create policy "remove shares" on public.shares for delete to authenticated using ((select private.is_member()) and (select auth.uid()) in (from_id, to_id));

do $$ begin
  if to_regprocedure('private.call(text)') is not null then
    perform cron.schedule('send-push', '1-59/5 * * * *', $c$select private.call('send-push')$c$);
  end if;
end $$;
-- Viewings and reminders.
alter table public.applications add column viewing_at timestamptz, add column viewing_told timestamptz;
grant update (viewing_at) on public.applications to authenticated;
alter table public.profiles add column schufa_told date; -- the report that the person was reminded about
-- A viewing that moves gets a new reminder.
create function private.viewing_moved() returns trigger language plpgsql set search_path = '' as $$
begin if new.viewing_at is distinct from old.viewing_at then new.viewing_told := null; end if; return new; end $$;
revoke execute on function private.viewing_moved() from public, anon, authenticated;
create trigger viewing_moved before update on public.applications for each row execute function private.viewing_moved();
-- Read these pages again, to pick up the address that takes enquiries.
update public.flats set details_at = null where landlord_id in ('wgf', 'amtsfeld');
commit;
