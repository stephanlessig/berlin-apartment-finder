# Berlin Apartment Finder

A private site for a small group of friends to find rental flats in Berlin. English and German, for phone and laptop.

Visitors see only the login page. Flats and personal data come from the database after a login, and only invited people have an account. Made-up sample flats for trying things out appear only on your own computer: serve `site/` and open `http://localhost:8000/?demo`.

## Parts

| Folder | What it does |
| --- | --- |
| `site/` | The website. Plain HTML, CSS and JavaScript, no build step. Published with GitHub Pages |
| `supabase/migrations/` | Database tables and access rules |
| `supabase/functions/check-flats/` | Reads landlords' public listing pages |
| `supabase/functions/send-push/` | Sends notifications to phones and laptops |
| `supabase/functions/send-alerts/` | Sends alert emails through Brevo |
| `tests/` | `npm test` for the rules and page readers, `tests/db.sh` for the access rules (needs Postgres) |

`site/js/match.js`, `places.js`, `transit.js`, `apply.js` and `letter.js` are copied to `supabase/functions/_shared/`, so that the site and the emails filter the same way. After a change, run `cp site/js/{match,places,transit,apply,letter}.js supabase/functions/_shared/`.

## Never commit

This repository is public. Passwords, service keys, email addresses of users and collected listings do not belong here. The two keys in `site/js/config.js` are made to be public: the Supabase *publishable* key and a Google Maps key that only works on this site's address.

## Setup

1. **Database:** apply the files in `supabase/migrations/` in order.
2. **Owner:** in the Supabase SQL editor, run `insert into public.invites values ('YOUR-EMAIL', true);` in lower case. Then create the account on the site, or under Authentication, Users, Add user while emails do not work yet. The owner invites others under Account.
3. **Sign-in settings:** set the site address under Authentication, URL Configuration. Set the minimum password length to 10. Supabase's own email only reaches the project's team, so add Brevo as custom SMTP before inviting friends.
4. **Functions:** deploy `check-flats` (either the files, or one line that imports `check-flats/index.ts` from a fixed commit of this repository). When Brevo is ready, also deploy `send-alerts` and set the secrets `BREVO_API_KEY`, `MAIL_FROM` and `SITE_URL` (ending in `/`).
5. **Schedule:** run `supabase/schedule.sql` with your own project address. It also makes the secret that protects the functions.
6. **Website:** put the publishable key in `site/js/config.js`. In the repository settings under Pages, choose "GitHub Actions" as the source.
7. **Google Maps:** restrict the key to the site's address and to the Maps JavaScript API. In the Google Cloud console, lower that API's daily quota to 320 map loads as a second safeguard. Google did not allow changing this quota during the free trial (30 December 2026), so check it again before the trial ends.

### Map limit

The database allows 300 Google map loads a day and 9,300 a month, counted in Google's time zone. Google's free amount is 10,000 a month. Above the limit, or when Google Maps fails, the site shows OpenStreetMap.

## Notifications

`send-push` runs every 5 minutes and follows each person's saved alerts. It makes its own signing key on the first run and keeps it in the database, where only the function can read it. Deploy it like `check-flats`, before or after the migration `20261231000004_notify_share.sql`, which also adds it to the schedule if `schedule.sql` was run before.

## Travel times

Worked out in the browser from `site/data/transit.json`: stops and lines of a weekday morning, simplified from the timetable of VBB Verkehrsverbund Berlin-Brandenburg GmbH ([CC BY](https://daten.berlin.de/datensaetze/vbb-fahrplandaten-gtfs)), read through the npm packages `vbb-trips` and `vbb-stations`. `tools/transit.cjs` builds the file again. The times are rough estimates.

## Contact page

Anyone can write without an account. The form calls the database function `send_message`, which checks the text and allows 5 messages a day per sender and 50 in total. Only the owner can read messages, under Account. Nothing happens automatically when a landlord agrees or objects. `contactForm` in `site/js/config.js` switches the form on. While it is off, the page shows only the email address.

## Adding a landlord

Every landlord is off by default (`landlords.enabled`). Before switching one on, check its terms and `robots.txt`, write a reader in `_shared/landlords.js`, and compare the results with the real page. Facts and the link are stored. Photos stay on the landlord's server and only their address is stored. Descriptions are stored. Where the terms ask for consent before texts or photos are reused, `landlords.show_media` is false and neither is kept.

Exact map positions come from Berlin's official address list (Geoportal Berlin, [dl-de/zero-2-0](https://www.govdata.de/dl-de/zero-2-0)).

The About page shows the full list with reasons, sources and alert links. It comes from `site/js/sources.js`. Update that file whenever a reader or a rule changes.

| Landlord | State (31 December 2026) |
| --- | --- |
| Gewobag, Grand City Property, Adler, Charlottenburger Baugenossenschaft | Read every 20 to 60 minutes, with photos and descriptions where the page has them. No ban on automated reading found in their terms or robots.txt |
| WBG Friedrichshain, WBG Amtsfeld, Covivio | Read every 30 to 60 minutes. Their terms ask for consent before reuse, so photos and descriptions are not kept |
| 21 cooperatives with nothing free (`landlords.watch_text`) | Every two hours the site checks whether the page still says so. When the sentence is gone, the page appears as a possible new offer |
| Deutsche Wohnen | Its search list answers "Unauthorized" to anything but its own search page, so that list is not used. Instead, the sitemap of flat pages named in its robots.txt is read every hour. That sitemap was empty on 31 December 2026; as soon as it names flats, they are read automatically |
| Vonovia | Not read. Same closed search list, and its sitemap of flat pages was empty too |
| degewo, Howoge, Gesobau, Stadt und Land, WBM, berlinovo, inberlinwohnen.de | Not read. Their terms or robots.txt rule it out |
