-- Photos (addresses only), descriptions, exact map positions, SCHUFA details and more landlords.
alter table public.flats
  add column title text check (length(title) <= 200),
  add column description text check (length(description) <= 6000),
  add column photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array'), -- [{ "u": address on the landlord's server, "t": caption }]
  add column lat double precision check (lat between 52.3 and 52.7),
  add column lng double precision check (lng between 13.0 and 13.8),
  add column geo_at timestamptz, -- when the address was last looked up
  add column members_only boolean not null default false;

alter table public.landlords
  -- false = the landlord's terms ask for consent before texts or photos are reused, so the site only links to the original page.
  add column show_media boolean not null default true,
  -- For landlords that have no flat at the moment: the sentence that says so. When it disappears, the page is shown as a new offer.
  add column watch_text text;

-- Read every flat page again, to pick up photos and descriptions.
update public.flats set details_at = null;
update public.landlords set show_media = false, every_minutes = 60 where id = 'wgf';
update public.landlords set every_minutes = 20 where id = 'gewobag';
update public.landlords set every_minutes = 60 where id = 'grandcity';

insert into public.landlords (id, name, type, source_url, every_minutes, show_media, enabled) values
  ('adler', 'Adler Group', 'priv', 'https://www.adler-group.com/suche/wohnung', 30, true, true),
  ('covivio', 'Covivio', 'priv', 'https://www.covivio.immo/wp/wp-admin/admin-ajax.php?action=search_object_list', 30, false, true),
  ('charlottenburger', 'Charlottenburger Baugenossenschaft', 'coop', 'https://charlotte1907.de/wohnungsangebote/woechentliche-angebote', 60, true, true),
  ('amtsfeld', 'WBG Amtsfeld', 'coop', 'https://www.wbg-amtsfeld.de/wohnungsangebote/', 60, false, true);

insert into public.landlords (id, name, type, source_url, every_minutes, watch_text, enabled) values
  ('altglienicke', 'WG Altglienicke', 'coop', 'https://www.wg-altglienicke.de/angebote/wohnungen', 120, 'aktuell keine freie Wohnung', true),
  ('bbwbg', 'Berlin Brandenburgische WBG', 'coop', 'https://www.bbwbg.de/wohnungssuche/', 120, 'derzeit keine Wohnungsangebote in Berlin', true),
  ('bremer-hoehe', 'WBG Bremer Höhe', 'coop', 'https://www.bremer-hoehe.de/', 120, 'keine Vermietungsangebote', true),
  ('bwv-koepenick', 'BWV Köpenick', 'coop', 'https://www.bwv-zk.de/wohnen-bauen/vermietungsangebote.html', 120, 'keine Wohnungen verfügbar', true),
  ('dpf', 'WBG DPF', 'coop', 'https://www.dpfonline.de/interessenten/angebote/', 120, 'Momentan gibt es keine verfügbaren Wohnung', true),
  ('erste-marzahner', 'Erste Marzahner WG', 'coop', 'https://www.emwg-eg.de/wohnungsangebote/', 120, 'Derzeit sind leider keine Wohnungen frei', true),
  ('ewg-pankow', 'EWG Berlin-Pankow', 'coop', 'https://www.ewg-pankow.de/wohnen/', 120, 'Aktuell ist leider kein Wohnungsangebot verfügbar', true),
  ('friedrichsheim', 'FriedrichsHeim', 'coop', 'https://www.friedrichsheim-eg.de/category/wohnungsangebote-fuer-alle/', 120, 'keine Wohnungsangebote für alle', true),
  ('gross-berlin', 'WBG Groß-Berlin', 'coop', 'https://www.wbg-berlin.de/index.php/wohnungsangebote', 120, 'Zurzeit stehen keine Wohnungen zur Verfügung', true),
  ('hellersdorfer-kiez', 'WBG Hellersdorfer Kiez', 'coop', 'https://www.hellersdorfer-kiez.de/wohnen/wohnungsangebote/', 120, 'Leider gibt es hier keine Beiträge', true),
  ('ideal', 'BG IDEAL', 'coop', 'https://bg-ideal.de/bg-wohnen/mietangebote/', 120, 'Momentan stehen keine Wohnungen zur Verfügung', true),
  ('luisenstadt', 'WBG Luisenstadt', 'coop', 'https://luisenstadteg.de/haeuser/vermietung/', 120, 'keine freien Wohnungen', true),
  ('maerkische-scholle', 'Märkische Scholle', 'coop', 'https://www.maerkische-scholle.de/wohnungsangebote.html', 120, 'leider keine Wohnungsangebote', true),
  ('neues-berlin', 'WBG NEUES BERLIN', 'coop', 'https://www.neues-berlin.de/wohnen/wohnungsangebote', 120, 'Derzeit verfügen wir über keine aktuellen Wohnungsangebote', true),
  ('nordost77', 'WG Nord Ost 77', 'coop', 'https://nordost77.de/wohnungsangebote/', 120, 'Zur Zeit keine Wohnungen verfügbar', true),
  ('paradies', 'ABG Paradies', 'coop', 'https://abg-paradies.de/wohnungsangebote/', 120, 'derzeit keine Wohnung anbieten', true),
  ('solidaritaet', 'WG Solidarität', 'coop', 'https://wg-solidaritaet.de/wohnen/mietangebote/', 120, 'keine Mietangebote zur Verfügung', true),
  ('treptower-park', 'WG Treptower Park', 'coop', 'https://www.berliner-genossenschaft.de/angebote/aktuelle-angebote/', 120, 'keine freien Wohnungen in unserem Bestand', true),
  ('vbv', 'Vaterländischer Bauverein', 'coop', 'https://www.vbveg.de/wohnungs-gewerbe-angebote.html', 120, 'Derzeit stehen keine Wohnungsangebote zur Verfügung', true),
  ('wbv-neukoelln', 'WBV Neukölln', 'coop', 'https://www.wbv-neukoelln.de/aktuelles/wohnungsangebote.html', 120, 'Keine passenden Angebote gefunden', true),
  ('wilhelmsruh', 'WBG Wilhelmsruh', 'coop', 'https://www.wbg-wilhelmsruh.de/wohnungen/freie-wohnungen/', 120, 'Aktuell sind alle Wohnungen vermietet', true);

-- ---------- SCHUFA ----------
alter table public.profiles add column schufa_date date check (schufa_date >= '2000-01-01');
grant update (schufa_date) on public.profiles to authenticated;

-- A private folder per person. The first part of the file name is the person's id, and only that person can read, add or delete it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('documents', 'documents', false, 10485760, array['application/pdf','image/jpeg','image/png']);
create policy "see own documents" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_member()));
create policy "add own documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_member()));
-- Deleting stays possible after an invitation is removed.
create policy "delete own documents" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
