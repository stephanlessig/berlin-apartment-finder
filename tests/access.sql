\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
create function pg_temp.denied(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'should have been refused: %', q;
end $$;
create function pg_temp.eq(got bigint, want bigint, what text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got %, want %', what, got, want; end if; end $$;

insert into invites values ('a@example.org', true), ('b@example.org', false);
select pg_temp.denied($$insert into auth.users(email) values ('stranger@example.org')$$);
insert into auth.users values (:'A', 'A@example.org'), (:'B', 'b@example.org');
insert into flats (landlord_id, ext_id, url, cold, size) values ('gewobag', '1', 'https://example.org/1', 400, 50);

set role anon;
select pg_temp.denied('select * from flats');
select pg_temp.denied('select * from profiles');
select pg_temp.denied('select claim_map_load()');
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.1"}', false);
select send_message('landlord', 'object', 'L', 'Org', 'l@example.org', 'Please remove our flats.');
select send_message('user', 'bug', '', '', '', 'A program wrote this text.', 'http://spam');
select pg_temp.denied('select * from messages');
select pg_temp.denied($$insert into messages (role, topic, body) values ('user', 'bug', 'straight into the table')$$);
select pg_temp.denied($$select send_message('landlord', 'consent', '', '', '', 'No address to reply to.')$$);
select pg_temp.denied($$select send_message('user', 'consent', '', '', '', 'Wrong topic for a user.')$$);
select pg_temp.denied($$select send_message('user', 'bug', '', '', 'x', 'Not an email address.')$$);
select send_message('user', 'bug', '', '', '', 'Message number ' || i) from generate_series(2, 5) i;
select pg_temp.denied($$select send_message('user', 'bug', '', '', '', 'One message too many.')$$);
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.2"}', false);
select send_message('user', 'bug', '', '', '', 'Somebody else can still write.');

set role authenticated;
select set_config('request.uid', :'A', false);
select pg_temp.eq((select count(*) from flats), 1, 'member sees flats');
select pg_temp.eq((select count(*) from profiles), 1, 'only own profile');
select pg_temp.eq((select count(*) from messages), 6, 'owner reads messages, spam is dropped');
update messages set done_at = now() where topic = 'object';
select pg_temp.denied($$update messages set body = 'changed afterwards'$$);
with d as (delete from messages where done_at is not null returning 1) select pg_temp.eq((select count(*) from d), 1, 'owner deletes messages');
update profiles set name = 'A', income = 3000;
select pg_temp.denied('update profiles set is_owner = false');
insert into alerts (name, filter) values ('x', '{}');
insert into applications (flat_id) values (1);
insert into marks (flat_id, kind) values (1, 'saved');
update applications set viewing_at = now() + interval '1 day';
select pg_temp.denied('update applications set viewing_told = now()');
select pg_temp.denied('update profiles set schufa_told = current_date');
insert into invites (email) values ('c@example.org');
select pg_temp.denied($$insert into invites values ('d@example.org', true)$$);
insert into storage.objects (bucket_id, name) values ('documents', :'A' || '/schufa.pdf');
select pg_temp.denied(format('insert into storage.objects (bucket_id, name) values (''documents'', %L)', '00000000-0000-0000-0000-00000000000b/x.pdf'));
select pg_temp.eq((select count(*) from storage.objects), 1, 'own document');
select pg_temp.denied('insert into flats (landlord_id, ext_id, url) values (''gewobag'', ''2'', ''https://x'')');

update profiles set wishes = '{"warm":"900"}', visit_at = now();
select pg_temp.denied('select push_key()');
select add_push_device('https://fcm.googleapis.com/x', repeat('a', 87), repeat('b', 22));
select pg_temp.eq((select count(*) from push_devices), 1, 'own device');
select pg_temp.eq((select count(*) from people()), 1, 'the other person, without yourself');
insert into shares (to_id, flat_id, note) values (:'B', 1, 'Look!');
select pg_temp.denied(format('insert into shares (to_id, flat_id, from_name) values (%L, 1, ''Somebody else'')', '00000000-0000-0000-0000-00000000000b'));
with u as (update shares set seen_at = now() returning 1) select pg_temp.eq((select count(*) from u), 0, 'only the receiver marks a share as seen');

select set_config('request.uid', :'B', false);
select pg_temp.eq((select count(*) from shares where from_name = 'A' and note = 'Look!'), 1, 'received share with the real name');
update shares set seen_at = now();
select pg_temp.denied($$update shares set note = 'changed'$$);
select pg_temp.eq((select count(*) from push_devices), 0, 'devices of another person');
select pg_temp.denied('select * from push_sends');
select add_push_device('https://fcm.googleapis.com/x', repeat('a', 87), repeat('b', 22));
select pg_temp.eq((select count(*) from push_devices), 1, 'a device moves to the account that turned it on last');
select pg_temp.eq((select count(*) from alerts) + (select count(*) from applications) + (select count(*) from marks), 0, 'nothing of another person');
select pg_temp.eq((select count(*) from invites) + (select count(*) from checks), 0, 'invites and checks are for the owner');
select pg_temp.denied($$insert into invites (email) values ('e@example.org')$$);
select pg_temp.denied('update profiles set is_owner = true');
select pg_temp.eq((select count(*) from storage.objects), 0, 'documents of another person');
select pg_temp.eq((select count(*) from messages), 0, 'messages are for the owner');
select pg_temp.denied('select * from private.message_tries');
with d as (delete from storage.objects returning 1) select pg_temp.eq((select count(*) from d), 0, 'cannot delete documents of another person');
select pg_temp.denied(format('insert into alerts (user_id, name, filter) values (%L, ''x'', ''{}'')', '00000000-0000-0000-0000-00000000000a'));
with d as (delete from alerts returning 1) select pg_temp.eq((select count(*) from d), 0, 'cannot delete others'' alerts');
select pg_temp.eq((select count(*) from generate_series(1, 305) where claim_map_load()), 300, 'daily map limit');
reset role;
truncate map_loads;
insert into map_loads select (now() at time zone 'America/Los_Angeles')::date - 0, 0;
update map_loads set loads = 0;
insert into map_loads values (date_trunc('month', now() at time zone 'America/Los_Angeles')::date, 9300) on conflict (day) do update set loads = 9300;
set role authenticated;
select pg_temp.eq((select claim_map_load()::int), 0, 'monthly map limit');
reset role;
delete from invites where email = 'b@example.org';
set role authenticated;
select pg_temp.eq((select count(*) from flats), 0, 'removed person loses access');
select pg_temp.eq((select count(*) from shares) + (select count(*) from people()), 0, 'removed person sees no shares or people');
select pg_temp.denied($$select add_push_device('https://fcm.googleapis.com/y', repeat('a', 87), repeat('b', 22))$$);
reset role;
update applications set viewing_told = now();
update applications set viewing_at = viewing_at + interval '1 hour';
select pg_temp.eq((select count(*) from applications where viewing_told is null), 1, 'a moved viewing gets a new reminder');
