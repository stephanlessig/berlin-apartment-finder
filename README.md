# Berlin Apartment Finder

A private site for a small group of friends to find rental flats in Berlin. English and German, for phone and laptop.

Until `site/js/config.js` has a Supabase key, the site shows made-up sample flats. Add `?demo` to the address to see them later, too.

## Parts

| Folder | What it does |
| --- | --- |
| `site/` | The website. Plain HTML, CSS and JavaScript, no build step. Published with GitHub Pages |
| `supabase/migrations/` | Database tables and access rules |
| `supabase/functions/check-flats/` | Reads landlords' public listing pages |
| `supabase/functions/send-alerts/` | Sends alert emails through Brevo |
| `tests/` | `npm test` for the rules and page readers, `tests/db.sh` for the access rules (needs Postgres) |

`site/js/match.js` and `places.js` are copied to `supabase/functions/_shared/`, so that the site and the emails filter the same way. After a change, run `cp site/js/{match,places}.js supabase/functions/_shared/`.

## Never commit

This repository is public. Passwords, service keys, email addresses of users and collected listings do not belong here. The two keys in `site/js/config.js` are made to be public: the Supabase *publishable* key and a Google Maps key that only works on this site's address.

## Setup

1. **Database:** apply the files in `supabase/migrations/` in order.
2. **Owner:** in the Supabase SQL editor, run `insert into public.invites values ('YOUR-EMAIL', true);` in lower case. Then create the account on the site, or under Authentication, Users, Add user while emails do not work yet. The owner invites others under Account.
3. **Sign-in settings:** set the site address under Authentication, URL Configuration. Set the minimum password length to 10. Supabase's own email only reaches the project's team, so add Brevo as custom SMTP before inviting friends.
4. **Functions:** deploy `check-flats`. When Brevo is ready, also deploy `send-alerts` and set the secrets `BREVO_API_KEY`, `MAIL_FROM` and `SITE_URL` (ending in `/`).
5. **Schedule:** run `supabase/schedule.sql` with your own project address. It also makes the secret that protects the functions.
6. **Website:** put the publishable key in `site/js/config.js`. In the repository settings under Pages, choose "GitHub Actions" as the source.
7. **Google Maps:** restrict the key to the site's address and to the Maps JavaScript API. In the Google Cloud console, lower that API's daily quota to 320 map loads as a second safeguard.

### Map limit

The database allows 300 Google map loads a day and 9,300 a month, counted in Google's time zone. Google's free amount is 10,000 a month. Above the limit, or when Google Maps fails, the site shows OpenStreetMap.

## Adding a landlord

Every landlord is off by default (`landlords.enabled`). Before switching one on, check its terms and `robots.txt`, write a reader in `_shared/landlords.js`, and compare the results with the real page. Only basic facts and the link are stored: no photos and no descriptions.

| Landlord | State (30 December 2026) |
| --- | --- |
| Gewobag | Read since the first test on the real pages |
| degewo | Off. [Its terms](https://www.degewo.de/rechtliche-hinweise) ban automated queries, so it needs written permission |
| Howoge | No reader. The flat list loads from an address that [robots.txt](https://www.howoge.de/robots.txt) closes to automated readers |
| Deutsche Wohnen | No reader. The [terms](https://www.deutsche-wohnen.com/nutzungsbedingungen) do not mention bots, but the flat list answers "Unauthorized" to anything but the site's own search page |
