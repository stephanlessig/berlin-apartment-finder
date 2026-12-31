-- More facts per flat, and Deutsche Wohnen as a landlord.
alter table public.flats
  add column street text check (length(street) <= 120),
  add column locality text check (length(locality) <= 80),
  add column deposit numeric(9,2),
  add column energy_class text check (energy_class in ('A+','A','B','C','D','E','F','G','H')),
  add column min_age smallint,
  add column details jsonb not null default '{}',
  add column tags text[] not null default '{}',
  add column details_at timestamptz; -- when the flat's own page was last read

-- Pages that turned out not to be flats for rent in Berlin, so that they are not read again.
alter table public.landlords add column skip text[] not null default '{}';

insert into public.landlords (id, name, type, source_url, every_minutes) values
  ('deuwo', 'Deutsche Wohnen', 'priv', 'https://www.deutsche-wohnen.com/sitemap-estate-expose.xml', 60);
