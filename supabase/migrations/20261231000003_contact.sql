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
