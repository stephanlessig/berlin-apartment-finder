-- Run once, after the functions are deployed. Replace YOUR-PROJECT. Needs pg_net, pg_cron and Vault, so it is not part of the tested migrations.
create extension if not exists pg_net;
create extension if not exists pg_cron;
-- The secret is made here and never leaves the database's vault.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret');
create function public.cron_secret_ok(given text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select decrypted_secret = given from vault.decrypted_secrets where name = 'cron_secret'), false)
$$;
revoke execute on function public.cron_secret_ok(text) from public, anon, authenticated;
grant execute on function public.cron_secret_ok(text) to service_role;
create function private.call(fn text) returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://YOUR-PROJECT.supabase.co/functions/v1/' || fn,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 150000)
$$;
revoke execute on function private.call(text) from public;
select cron.schedule('check-flats', '*/5 * * * *', $$select private.call('check-flats')$$);
-- Once Brevo is connected and send-alerts is deployed:
-- select cron.schedule('send-alerts', '2-59/5 * * * *', $$select private.call('send-alerts')$$);
