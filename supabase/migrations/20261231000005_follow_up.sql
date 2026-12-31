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
