import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matches, sorted, toFlat, wbsFits, locate, km, blankFilter } from '../site/js/match.js';
import { SOURCES, GROUPS, overview } from '../site/js/sources.js';
import { letter, schufaFresh } from '../site/js/letter.js';
import { clusters, groups } from '../site/js/maps-groups.js';
import { ADAPTERS, robotsAllow, stillNone, de, districtOf } from '../supabase/functions/_shared/landlords.js';
import { addressUrl, parseStreet, pickAddress } from '../supabase/functions/_shared/geo.js';
import { alertMail, pick } from '../supabase/functions/_shared/mail.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const L = { id: 'degewo', name: 'degewo', type: 'state', message_limit: 255 };
const flat = o => toFlat({ id: 1, url: 'https://x', landlord_id: 'degewo', plz: '10439', district: 6, rooms: '2.0', size: '58.00', cold: '452', warm: '634', wbs_needed: false, first_seen: new Date().toISOString(), ...o }, L);
const F = o => ({ ...blankFilter(), ...o });

test('website and functions use the same rules', () => {
  for (const f of ['match.js', 'places.js', 'transit.js', 'apply.js', 'letter.js']) assert.equal(read(`../site/js/${f}`), read(`../supabase/functions/_shared/${f}`), f);
});
test('min and max, also with a German comma', () => {
  assert.ok(matches(flat(), F({ r: { warm: ['600', '700'], rooms: ['1,5', ''] } })));
  assert.ok(!matches(flat(), F({ r: { warm: ['', '633'] } })));
  assert.ok(!matches(flat(), F({ r: { rooms: ['2,5', ''] } })));
});
test('missing details stay in unless switched off', () => {
  const f = flat({ warm: null, plz: null });
  assert.ok(matches(f, F({ r: { warm: ['', '500'] }, near: '10439', km: '1' })));
  assert.ok(!matches(f, F({ r: { warm: ['', '500'] }, unk: false })));
  assert.ok(!matches(f, F({ near: '10439', km: '1', unk: false })));
});
test('location', () => {
  assert.ok(Math.abs(km(locate('Alexanderplatz'), locate('zoologischer garten')) - 5.7) < .3);
  assert.ok(matches(flat(), F({ plz: '13, 104' }))); assert.ok(!matches(flat(), F({ plz: '12' })));
  assert.ok(!matches(flat(), F({ near: '12524', km: '10' }))); assert.ok(!matches(flat(), F({ d: [4] })));
});
test('WBS', () => {
  const f = flat({ wbs_needed: true, wbs: ['140', '160'] });
  assert.equal(wbsFits(f, ''), false); assert.equal(wbsFits(f, '140'), true); assert.equal(wbsFits(f, '100'), false);
  assert.equal(wbsFits(flat({ wbs_needed: true }), '100'), null);
  assert.ok(!matches(f, F({ wbs: 'mine' }), { wbs: '' })); assert.ok(matches(f, F({ wbs: 'mine' }), { wbs: '160' })); assert.ok(!matches(f, F({ wbs: 'no' })));
});
test('sorting puts unknown rents last', () => {
  assert.deepEqual(sorted([flat({ id: 1, warm: null }), flat({ id: 2, warm: 900 }), flat({ id: 3, warm: 500 })], F({ sort: 'warm' })).map(f => f.id), [3, 2, 1]);
});
test('exact addresses get their own pin, and close pins join until the map is near', () => {
  const at = (id, lat, lng) => flat({ id, lat, lng }), gs = groups([at(1, 52.55, 13.41), at(2, 52.551, 13.411), at(3, 52.45, 13.3), flat({ id: 4 })]);
  assert.equal(gs.length, 4); assert.deepEqual(gs.map(g => g.approx), [false, false, false, true]);
  assert.equal(clusters(gs, 11).length, 2); assert.equal(clusters(gs, 18).length, 4); assert.equal(clusters(gs, 11, [gs[0].key]).length, 3);
  assert.equal(clusters(gs, 11).reduce((n, c) => n + c.flats.length, 0), 4);
  assert.ok(!matches(at(1, 52.55, 13.41), F({ near: '10439', km: '0,1' }))); assert.ok(matches(flat(), F({ near: '10439', km: '0,1' })));
});
test('SCHUFA: three months or newer', () => {
  const now = new Date('2026-12-31T12:00Z'), f = flat(), me = { name: 'A', phone: '1', wbs: '', schufaDate: new Date().toISOString().slice(0, 10) };
  assert.ok(schufaFresh('2026-10-15', now)); assert.ok(!schufaFresh('2026-09-20', now)); assert.ok(!schufaFresh('2027-01-05', now)); assert.ok(!schufaFresh(null, now));
  assert.match(letter(f, me, false), /SCHUFA-Auskunft vom/); assert.doesNotMatch(letter(f, { ...me, schufaDate: '2020-01-01' }, false), /SCHUFA/);
});
test('pins are grouped by postal code', () => assert.deepEqual(groups([flat(), flat(), flat({ plz: '10115' }), flat({ plz: null })]).map(g => g.flats.length), [2, 1]));

test('German numbers and localities', () => {
  assert.equal(de('1.234,56'), 1234.56); assert.equal(de('880.48'), 880.48); assert.equal(de('58'), 58);
  assert.equal(districtOf('Marzahn Mitte'), 3); assert.equal(districtOf('Mitte'), 4); assert.equal(districtOf('Altglienicke'), 11); assert.equal(districtOf('Nirgendwo'), null);
  assert.equal(districtOf('Gropiusstadt'), 5); assert.equal(districtOf('Französisch Buchholz'), 6);
});
test('Gewobag list and detail page', () => {
  const base = 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/?objekttyp%5B%5D=wohnung', G = ADAPTERS.gewobag, html = read('fixtures/gewobag-list.html');
  const list = G.list(html, base, '2027-01-05');
  assert.equal(list.length, 3);
  assert.deepEqual(list[0], { ext_id: '1111-22222-0101-0001', url: 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/1111-22222-0101-0001/', plz: '13599', size: 59.65, rooms: 2, warm: 912.66, free_from: '2026-12-01', district: 8, wbs: ['220'], wbs_needed: true, features: ['balcony', 'lift'] });
  assert.deepEqual([list[1].plz, list[1].rooms, list[1].warm, list[1].district, list[1].free_from, list[1].wbs_needed, list[1].features], ['10825', 3, 1250.04, 10, '2027-01-05', false, ['bath']]);
  assert.deepEqual([list[2].wbs, list[2].wbs_needed], [[], true]);
  assert.deepEqual(G.nextPages(html, base), ['https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/page/2/?objekttyp%5B0%5D=wohnung&sort-by=recent']);
  assert.deepEqual(G.detail(read('fixtures/gewobag-detail.html'), '2027-01-05'), { cold: 871.24, warm: 1250.04, service: 189.4, heating: 189.4, floor: 7, year: 2026, energy: 63.8, wbs: ['160', '180', '220'], wbs_needed: true, street: 'Beispielstraße 2', locality: 'Schöneberg', deposit: 2613.72, energy_class: 'B', min_age: 60,
    details: { kind: 'Neubau', certificate: 'bedarf', energy_source: 'Fernwärme' }, tags: ['Balkon/Terasse', 'Fahrstuhl', 'kein barrierearmer Zugang bis zum Mietobjekt (ab 4 Stufen)', 'Haustiere erlaubt'], features: ['balcony', 'lift', 'pets'],
    title: 'WohnAktiv! ab 60 Jahren', description: 'Es gibt keine Mieterkeller. Ein Wohnberechtigungsschein 160, 180 oder 220 ist erforderlich.', photos: [{ u: 'https://www.gewobag.de/wp-content/uploads/gewo-immo-media/1/a.jpg', t: 'Ausblick' }, { u: 'https://www.gewobag.de/wp-content/uploads/gewo-immo-media/1/plan.gif', t: 'Grundriss' }] });
});
test('Grand City list and detail page', () => {
  const G = ADAPTERS.grandcity, list = G.list(read('fixtures/grandcity-list.html'), 'https://www.grandcityproperty.de/mieten/wohnungssuche/wohnung-berlin');
  assert.deepEqual(list, [{ ext_id: '1000_00001_001_0001', url: 'https://www.grandcityproperty.de/mieten/wohnungssuche/berlin/musterweg-1/1000_00001_001_0001', plz: '13507', cold: 951.15, size: 37, rooms: 2, features: ['lift'] }], 'only Berlin');
  assert.deepEqual(G.detail(read('fixtures/grandcity-detail.html'), '2027-01-05'), { cold: 951.15, service: 115.63, heating: 58.93, warm: 1125.71, free_from: '2027-01-05', floor: 3, year: 2017, energy: 59.9, street: 'Musterweg 1', deposit: 2853.45,
    details: { condition: 'Gepflegt', certificate: 'bedarf', energy_source: 'Fernwärme', object_no: '1000/00001/001/0001' }, tags: ['EBK', 'Aufzug', 'Dusche', 'Keller', 'Tageslichtbad'], features: ['lift', 'kitchen', 'shower', 'cellar', 'bathwin'],
    title: 'Muster', description: 'Ein Haus.\nIm Hof.', photos: [{ u: 'https://www.grandcityproperty.de/grandcityproperty.de/real-estates/1/2/image-thumb__2__real-estate-detail/wohnzimmer.35f48203.jpg' }] });
});
test('WBG Friedrichshain list and detail page', () => {
  const W = ADAPTERS.wgf;
  assert.deepEqual(W.list(read('fixtures/wgf-list.html'), 'https://wgf.berlin/services/wohnung-finden/'), [{ ext_id: 'muster-1', url: 'https://wgf.berlin/wohnungsinserat/muster-1/', plz: '10249', features: [], rooms: 1, size: 40, cold: 623, district: 1 }]);
  assert.deepEqual(W.detail(read('fixtures/wgf-detail.html'), '2027-01-05'), { cold: 623, service: 98, heating: 67.89, warm: 788, shares: 930, free_from: '2027-02-01', floors: 7, floor: 4, year: 2023, features: ['lift', 'balcony', 'shower'], street: 'Musterstraße 1', details: { floor_cover: 'Vinyl', entry_fee: '100' }, tags: [], photos: [] });
});
test('Deutsche Wohnen sitemap and flat page', () => {
  const D = ADAPTERS.deuwo, xml = read('fixtures/deuwo-sitemap.xml'), page = read('fixtures/deuwo-detail.html');
  assert.deepEqual(D.list(xml), [{ ext_id: '89-1000000001', url: 'https://www.deutsche-wohnen.com/mieten/mietangebote/muster-89-1000000001', features: [] }]);
  assert.ok(D.hasList(xml)); assert.deepEqual(D.list('<urlset>\n</urlset>'), []);
  assert.deepEqual(D.detail(page, '2027-01-05'), { plz: '10315', locality: 'Friedrichsfelde', district: 2, street: 'Musterstr. 23', rooms: 3, size: 59.19, cold: 702.59, warm: 925.59, service: 153, heating: 70, deposit: 2107.77, free_from: '2027-01-23', floor: 3, year: 1959, energy: 120, energy_class: 'D', wbs: [], wbs_needed: false, title: 'Nachmieter gesucht!', description: 'Muster.',
    details: { kind: 'Etagenwohnung', heating_type: 'Zentral', energy_source: 'Gas', certificate: 'bedarf', object_no: '89-1000000001' }, tags: ['Balkon', 'Bad mit Fenster', 'Mieterkeller', 'Badewanne eingemauert'], features: ['balcony', 'bath', 'cellar', 'bathwin'] });
  assert.equal(D.detail(page.replace('10315&#x20;Berlin', '01067&#x20;Dresden'), '2027-01-05'), null);
  assert.throws(() => D.detail('<html></html>', '2027-01-05'));
});
test('Adler, Covivio, Charlottenburger and Amtsfeld', () => {
  const T = '2027-01-05', { adler, covivio, charlottenburger, amtsfeld } = ADAPTERS;
  const a = adler.list(read('fixtures/adler-list.html'), 'https://www.adler-group.com/suche/wohnung');
  assert.deepEqual(a, [{ ext_id: '101', url: 'https://www.adler-group.com/expose?tx%5Baction%5D=show&tx%5Blisting%5D=101&cHash=abc', plz: '13125', features: [], size: 129.54, rooms: 4 }], 'only Berlin');
  assert.deepEqual(adler.detail(read('fixtures/adler-detail.html'), T), { size: 123.22, rooms: 4, warm: 2250, cold: 1910, service: 220, heating: 120, deposit: 5730, free_from: '2026-10-01', street: 'Musterweg 8a/10a', wbs: [], wbs_needed: false, details: {}, tags: ['großzügiger Balkon', 'voll ausgestattete Einbauküche'], features: ['balcony', 'kitchen'], title: 'Muster 4-Zimmer-Wohnung', description: 'Ein Musterhaus.\nAusstattung\n- 4 Zimmer - großzügiger Balkon - voll ausgestattete Einbauküche', photos: [{ u: 'https://resources.everreal.co/adler-ag/a/listing/b/images/c.jpg' }] });
  const o = { id: 7, objektart: 'wohnung', warmmiete: '1.153,00', kaltmiete: '885,00', location: { lat: '52.6', lng: '13.32' }, strasse: 'Musterdamm', hausnummer: '20', plz: '13469', ort: 'Berlin', regionaler_zusatz: 'Waidmannslust', anzahl_zimmer: '2', wohnflaeche: '72.4', images: ['<img src="https://www.covivio.immo:443/app/uploads/immobilien/1-375x260.jpg" alt="Schlafzimmer" />'], merkmale: ['Balkon'], url: 'https://www.covivio.immo/objekt/berlin/x/' };
  assert.deepEqual(covivio.list(JSON.stringify({ success: true, data: JSON.stringify({ objects: [o, { ...o, ort: 'Essen' }] }) })), [{ ext_id: '7', url: o.url, plz: '13469', cold: 885, warm: 1153, size: 72.4, rooms: 2, street: 'Musterdamm 20', locality: 'Waidmannslust', district: 7, lat: 52.6, lng: 13.32, features: ['balcony'], photos: [{ u: 'https://www.covivio.immo/app/uploads/immobilien/1.jpg', t: 'Schlafzimmer' }] }]);
  const c = covivio.detail(read('fixtures/covivio-detail.html'), T);
  assert.deepEqual([c.cold, c.warm, c.deposit, c.floor, c.year, c.energy, c.energy_class, c.wbs_needed, c.free_from, c.features, c.details.certificate, c.description], [885, 1153, 1770, 3, 1913, 59, 'B', false, '2027-01-01', ['balcony', 'bath'], 'verbrauch', 'Ein Musterhaus.\nIm Grünen.\n\nMit Balkon, das Wannenbad ist gefliest.']);
  assert.equal(covivio.detail(read('fixtures/covivio-detail.html').replace('nicht erforderlich', 'erforderlich'), T).wbs_needed, true);
  assert.deepEqual(covivio.detail(read('fixtures/covivio-detail.html').replace('Muster 2-Zimmer', 'Senioren-Wohnung'), T).tags, ['Seniorenwohnen']);
  const [m] = charlottenburger.list(read('fixtures/charlottenburger-list.html'), 'https://charlotte1907.de/w', T);
  assert.deepEqual([m.ext_id, m.plz, m.street, m.district, m.floor, m.rooms, m.size, m.warm, m.members_only, m.lat, m.lng, m.features, m.year], ['1/80/32/999', '13587', 'Musterstr. 63 a', 8, 0, 2.5, 64.54, 676.22, true, 52.559981, 13.207851, ['bath', 'cellar'], 1927]);
  assert.deepEqual(amtsfeld.list(read('fixtures/amtsfeld-list.html'), 'https://www.wbg-amtsfeld.de/wohnungsangebote/'), [{ ext_id: '9', url: 'https://www.wbg-amtsfeld.de/wohnungsangebote/?objekt=9', plz: '12559', street: 'Muster-Allee-Straße 7', rooms: 2, size: 59.8, cold: 699.66, warm: 931.67, features: [] }]);
  const f = amtsfeld.detail(read('fixtures/amtsfeld-detail.html'), T); assert.deepEqual([f.shares, f.floor, f.energy, f.year, f.features, f.details.energy_source], [1550, 4, 64.9, 2024, ['balcony', 'lift'], 'Fernwärme']);
});
test('landlords without a flat', () => {
  assert.ok(stillNone('<p>Aktuell haben wir <b>leider</b> keine Wohnungs&shy;angebote.</p>', 'leider keine Wohnungsangebote')); assert.ok(!stillNone('<p>2 Zimmer frei</p>', 'leider keine Wohnungsangebote'));
});
test('exact address', () => {
  assert.deepEqual(parseStreet('Daumstr. 54B'), { name: 'daumstraße', no: 54, letter: 'B' }); assert.deepEqual(parseStreet('Röbellweg 8a/10a'), { name: 'röbellweg', no: 8, letter: 'A' });
  assert.equal(parseStreet('Langer-See-Str. 9').name, 'langerseestraße'); assert.equal(parseStreet('Musterweg'), null); assert.equal(parseStreet('Straße des 17. Juni 135').no, 135);
  assert.match(addressUrl(54, '13599'), /hnr%3D54\+AND\+plz%3D%2713599%27/);
  const at = (z, x) => ({ geometry: { type: 'Point', coordinates: [x, 52.5] }, properties: { hnr: 54, hnr_zusatz: z, str_name: 'Daumstraße', bez_name: 'Spandau', ort_name: 'Haselhorst' } }), list = { features: [at(null, 13.1), at('B', 13.2)] };
  assert.deepEqual(pickAddress(list, parseStreet('Daumstr. 54B')), { lat: 52.5, lng: 13.2, district: 8, locality: 'Haselhorst' });
  assert.equal(pickAddress(list, parseStreet('Daumstr. 54')).lng, 13.1); assert.equal(pickAddress(list, parseStreet('Daumstr. 55')), null);
});
test('energy class, deposit and minimum age', () => {
  assert.ok(matches(flat({ energy_class: 'B' }), F({ ecl: 'C' }))); assert.ok(!matches(flat({ energy_class: 'D' }), F({ ecl: 'C' })));
  assert.ok(matches(flat(), F({ ecl: 'C' }))); assert.ok(!matches(flat(), F({ ecl: 'C', unk: false })));
  assert.ok(!matches(flat({ deposit: '2000' }), F({ r: { deposit: ['', '1500'] } })));
  assert.ok(!matches(flat({ min_age: 60 }), F({ noAge: true }))); assert.ok(!matches(flat({ tags: ['Seniorenwohnen'] }), F({ noAge: true }))); assert.ok(matches(flat(), F({ noAge: true })));
});
test('robots.txt', () => {
  const t = 'User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /typo3/\nDisallow: /*.json$\nAllow: /typo3/ok';
  assert.ok(robotsAllow(t, '/immosuche')); assert.ok(!robotsAllow(t, '/typo3/x')); assert.ok(robotsAllow(t, '/typo3/ok')); assert.ok(!robotsAllow(t, '/a/list.json')); assert.ok(robotsAllow('', '/'));
});
test('alerts: right flats, never twice, daily ones once a day', () => {
  const now = Date.now(), old = new Date(now - 864e5).toISOString(), a = { is_on: true, freq: 'now', created_at: old, filter: { r: { warm: ['', '700'] } } };
  const fs = [flat({ id: 1 }), flat({ id: 2 }), flat({ id: 3, warm: 900 }), flat({ id: 4, first_seen: new Date(now - 2 * 864e5).toISOString() })];
  const ids = (alerts, sent = []) => pick(alerts, fs, new Set(sent), {}, matches, now).flats.map(f => f.id);
  assert.deepEqual(ids([a]), [1, 2]); assert.deepEqual(ids([a], [1]), [2]); assert.deepEqual(ids([{ ...a, is_on: false }]), []);
  assert.deepEqual(ids([{ ...a, freq: 'day', last_sent: new Date(now - 36e5).toISOString() }]), []);
});
test('alert email', () => {
  const m = alertMail({ lang: 'de' }, [flat({ landlord_id: 'x', wbs_needed: true, wbs: ['140'] })], 'https://site/');
  assert.equal(m.subject, 'Neue Wohnung: 2 Zimmer, 58 m², 634 € warm, 10439 Pankow'); assert.match(m.text, /https:\/\/site\/#flat-1/); assert.match(m.html, /WBS 140/);
});
test('letter fits the landlord form', () => {
  const me = { name: 'Alex Sample', phone: '030 555 0147', people: 2, income: 3100, wbs: '140', message: '' };
  assert.ok(letter(flat(), me, false).length <= 255);
  const long = letter({ ...flat(), limit: null, type: 'coop' }, me, false);
  assert.match(long, /Mitglied Ihrer Genossenschaft werden/); assert.doesNotMatch(long, /[{}]/);
  assert.doesNotMatch(letter({ ...flat(), limit: null }, { name: '', phone: '', people: null, income: null, wbs: '', message: '' }, false), /null|undefined|[{}]/);
});

test('the landlord overview is complete: a reason for everyone, proof for every ban, in both languages', () => {
  assert.equal(new Set(SOURCES.map(s => s.n)).size, SOURCES.length);
  for (const s of SOURCES) {
    assert.ok(GROUPS[s.g] && s.w.length === 2 && s.w.every(Boolean), s.n);
    if (s.g === 'rules') assert.ok(s.r, s.n + ' needs a link to the rule');
    if (s.g === 'read') assert.match(s.e, /^[yrn]{4}$/); else assert.ok(!s.e);
    if (['mail', 'feed', 'match'].includes(s.a[0])) assert.ok(s.a[1], s.n + ' needs an alert link');
    for (const u of [s.u, s.r?.[0], s.a[1]]) if (u) assert.equal(new URL(u).protocol, 'https:');
  }
  assert.equal(SOURCES.filter(s => s.t === 'coop').length, 70);
  // The pages the overview calls watched are exactly the watched pages in the database
  const sql = read('../supabase/migrations/20261231000002_photos_map_schufa.sql'), db = [...sql.matchAll(/'(https:[^']+)', 120, '/g)].map(m => m[1]).sort();
  assert.deepEqual(SOURCES.filter(s => s.g === 'watch').map(s => s.u).sort(), db);
  for (const L of [(e, d) => e, (e, d) => d]) assert.doesNotMatch(overview(L), /undefined|null|NaN/);
});

test('alerts use the three traffic light colours, each with an icon and words', () => {
  const html = overview(e => e), n = c => html.split(`class="bx ${c}"`).length - 1;
  assert.equal(n('g') + n('y') + n('r'), SOURCES.length);
  assert.equal(n('r'), SOURCES.filter(s => s.a[0] === 'no').length);
});

test('logos load from the landlord, are allowed by the page, and are left out where consent is needed', async () => {
  const { LOGOS } = await import('../site/js/logos.js'), csp = read('../site/index.html');
  for (const [id, u] of Object.entries(LOGOS)) { assert.ok(csp.includes(new URL(u).origin), id); assert.ok(!['covivio', 'wgf', 'amtsfeld'].includes(id)); }
});

test('messages from strangers are shown as plain text, and every topic is known to the database', async () => {
  const { contact, inbox, TOPICS } = await import('../site/js/contact.js'), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), L = e => e;
  const html = inbox([{ id: 1, role: 'landlord', topic: 'object', name: '<img>', org: '<b>', email: 'a"b@example.org', body: '<script>', at: 0, done: false }], L, esc, () => 'today');
  assert.doesNotMatch(html, /<img|<script|<b>|a"b/); assert.match(html, /not verified/);
  const sql = read('../supabase/migrations/20261231000003_contact.sql');
  for (const role in TOPICS) { assert.ok(sql.includes(`role = '${role}' and topic in (${Object.keys(TOPICS[role]).map(t => `'${t}'`).join(',')})`), role); for (const topic in TOPICS[role]) assert.doesNotMatch(contact({ role, topic }, L, esc), /undefined/); }
});

test('travel times are plausible, and unknown places give no time', async () => {
  const { place, travelTo, useNetwork } = await import('../site/js/transit.js');
  useNetwork(JSON.parse(read('../site/data/transit.json')));
  const to = travelTo(place('Alexanderplatz')), t = p => to(place(p));
  assert.ok(t('Zoologischer Garten') >= 15 && t('Zoologischer Garten') <= 30); assert.ok(t('Rathaus Spandau') > t('Zoologischer Garten')); assert.ok(t('BER Airport') >= 40 && t('BER Airport') <= 75);
  assert.equal(place('Atlantis'), null); assert.ok(place('Westkreuz')); assert.equal(to(null), null);
  assert.equal(read('../site/js/transit.js'), read('../supabase/functions/_shared/transit.js'));
});

test('the match score never counts missing details against a flat', async () => {
  const { score } = await import('../site/js/score.js'), W = { warm: '1000', size: '50', rooms: '2', work: 'x', trip: '30' };
  assert.equal(score({ warm: 900, size: 60, rooms: 2 }, W, () => 20).pct, 100);
  assert.equal(score({ warm: 900, size: null, rooms: null }, W, () => null).pct, 100);
  assert.equal(score({ warm: null, size: null, rooms: null }, W, () => null).pct, null);
  assert.equal(score({ warm: 1150, size: 60, rooms: 2 }, { warm: '1000' }).pct, 50);
  assert.equal(score({ warm: 900 }, {}).pct, null);
  assert.ok(score({ warm: 5000, size: 10, rooms: 1 }, W, () => 99).pct >= 0);
});

test('filters for travel time and for flats since the last visit', () => {
  const f = { ...flat(), seen: 1000 };
  assert.equal(matches(f, { trip: '30' }, { minutes: () => 31 }), false); assert.equal(matches(f, { trip: '30' }, { minutes: () => 30 }), true);
  assert.equal(matches(f, { trip: '30' }, { minutes: () => null }), true); assert.equal(matches(f, { trip: '30', unk: false }, { minutes: () => null }), false); assert.equal(matches(f, { trip: '30' }, {}), true);
  assert.equal(matches(f, { age: 'visit' }, { since: 1000 }), false); assert.equal(matches(f, { age: 'visit' }, { since: 999 }), true);
});

test('notifications: only push services, readable for the device only, removed when gone', async () => {
  const { b64, flatMessage, newKey, push, pushHost } = await import('../supabase/functions/_shared/push.js'), { flatLine } = await import('../supabase/functions/_shared/mail.js');
  assert.ok(pushHost('https://web.push.apple.com/x') && pushHost('https://fcm.googleapis.com/x'));
  for (const u of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.example.org', 'https://localhost', 'https://a@example.org/fcm.googleapis.com', 'x']) assert.equal(pushHost(u), false);
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), key = await newKey();
  const device = { endpoint: 'https://fcm.googleapis.com/x', p256dh: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), auth: b64(new Uint8Array(16)) };
  let sent; const answer = status => async (u, o) => { sent = o; return new Response(null, { status }); };
  assert.equal(await push(device, { title: 'secret' }, key, 'https://example.org/', answer(201)), 'sent');
  assert.ok(!Buffer.from(sent.body).includes('secret')); assert.match(sent.headers.authorization, /^vapid t=.+, k=.+/);
  assert.equal(await push(device, {}, key, 'https://example.org/', answer(410)), 'gone'); assert.equal(await push(device, {}, key, 'https://example.org/', answer(500)), 'failed');
  assert.equal(await push({ ...device, endpoint: 'https://example.org' }, {}, key, 'https://example.org/', () => assert.fail('must not be contacted')), 'gone');
  assert.equal(flatMessage('de', [flat({ id: 7 })], flatLine('de')).url, '#flat-7'); assert.match(flatMessage('en', [flat(), flat()], flatLine('en')).title, /2 new flats/);
});

test('applying: fit check warns, unknown stays unknown, email only where the landlord offers it', async () => {
  const { berlinInput, fromBerlin, hurdles, mailLink, mailTo, schufaDays, twin } = await import('../site/js/apply.js'), me = { name: 'A & B', phone: '1', people: 1, income: 3000, wbs: '140', message: '' };
  const codes = (f, m = me, member = false) => Object.fromEntries(hurdles(f, m, member).map(x => [x[1], x[0]])), base = { type: 'priv', wbs: [], wbsNeeded: false, rooms: 2, size: 48, warm: 900, landlord: 'gewobag', plz: '10115', street: 'Weg 1', url: 'https://example.org/1', det: {} };
  assert.deepEqual(codes(base), { income: true }); assert.equal(codes({ ...base, warm: 1500 }).income, false);
  assert.deepEqual(codes({ ...base, warm: null, cold: null, rooms: null }), { income: null, people: null }); assert.deepEqual(codes(base, { ...me, income: null, people: null }), { income: null, people: null });
  assert.equal(codes({ ...base, wbsNeeded: true, wbs: ['140'] }).wbs, true); assert.equal(codes({ ...base, wbsNeeded: true, wbs: ['140'] }).wbsRooms, undefined); assert.equal(codes({ ...base, wbsNeeded: true, wbs: ['140'], rooms: 3 }).wbsRooms, false);
  assert.equal(codes({ ...base, wbsNeeded: true, wbs: [] }).wbs, null); assert.equal(codes({ ...base, wbsNeeded: true }, { ...me, wbs: '' }).wbs, false);
  assert.equal(codes({ ...base, type: 'coop', membersOnly: true }).membersOnly, false); assert.equal(codes({ ...base, type: 'coop', membersOnly: true }, me, true).member, true);
  assert.equal(mailTo(base), 'vermietung@gewobag.de'); assert.equal(mailTo({ ...base, text: 'Bitte über die Schaltfläche Anfrage senden' }), null); assert.equal(mailTo({ ...base, landlord: 'adler' }), null); assert.equal(mailTo({ ...base, landlord: 'x', det: { apply_email: 'a@b.de?bcc=c@d.de' } }), null);
  const u = new URL(mailLink(base, me, false)); assert.equal(u.pathname, 'vermietung@gewobag.de'); assert.deepEqual([...u.searchParams.keys()], ['subject', 'body']); assert.match(u.searchParams.get('body'), /A & B/);
  assert.ok(twin({ ...base, id: 2 }, [{ ...base, id: 1 }])); assert.equal(twin({ ...base, id: 2, size: 70 }, [{ ...base, id: 1 }]), null); assert.equal(twin({ ...base, id: 1 }, [{ ...base, id: 1 }]), null);
  assert.equal(fromBerlin('2027-01-05T17:00'), '2027-01-05T16:00:00.000Z'); assert.equal(fromBerlin('2027-07-05T17:00'), '2027-07-05T15:00:00.000Z'); assert.equal(berlinInput('2027-07-05T15:00:00Z'), '2027-07-05T17:00');
  assert.equal(schufaDays('2026-10-10', new Date('2026-12-31T08:00Z')), 10); assert.equal(schufaDays(null), null); assert.ok(schufaDays('2026-06-01', new Date('2026-12-31')) < 0);
});
