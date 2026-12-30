-- Run once in the Supabase SQL editor, after the functions are deployed.
-- Replace the two values below. Do not commit real values: this repository is public.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('https://YOUR-PROJECT.supabase.co', 'project_url');
select vault.create_secret('THE-SAME-VALUE-AS-CRON_SECRET', 'cron_secret');

create or replace function private.call(fn text) returns void language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/' || fn,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 150000)
$$;
revoke execute on function private.call(text) from public;
select cron.schedule('check-flats', '*/5 * * * *', $$select private.call('check-flats')$$);
select cron.schedule('send-alerts', '2-59/5 * * * *', $$select private.call('send-alerts')$$);
