import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matches, sorted, toFlat, wbsFits, locate, km, blankFilter } from '../site/js/match.js';
import { letter } from '../site/js/letter.js';
import { groups } from '../site/js/maps-groups.js';
import { ADAPTERS, robotsAllow, de, districtOf } from '../supabase/functions/_shared/landlords.js';
import { alertMail, pick } from '../supabase/functions/_shared/mail.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const L = { id: 'degewo', name: 'degewo', type: 'state', message_limit: 255 };
const flat = o => toFlat({ id: 1, url: 'https://x', landlord_id: 'degewo', plz: '10439', district: 6, rooms: '2.0', size: '58.00', cold: '452', warm: '634', wbs_needed: false, first_seen: new Date().toISOString(), ...o }, L);
const F = o => ({ ...blankFilter(), ...o });

test('website and functions use the same rules', () => {
  for (const f of ['match.js', 'places.js']) assert.equal(read(`../site/js/${f}`), read(`../supabase/functions/_shared/${f}`), f);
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
    details: { kind: 'Neubau', certificate: 'bedarf', energy_source: 'Fernwärme' }, tags: ['Balkon/Terasse', 'Fahrstuhl', 'kein barrierearmer Zugang bis zum Mietobjekt (ab 4 Stufen)', 'Haustiere erlaubt'], features: ['balcony', 'lift', 'pets'] });
});
test('Grand City list and detail page', () => {
  const G = ADAPTERS.grandcity, list = G.list(read('fixtures/grandcity-list.html'), 'https://www.grandcityproperty.de/mieten/wohnungssuche/wohnung-berlin');
  assert.deepEqual(list, [{ ext_id: '1000_00001_001_0001', url: 'https://www.grandcityproperty.de/mieten/wohnungssuche/berlin/musterweg-1/1000_00001_001_0001', plz: '13507', cold: 951.15, size: 37, rooms: 2, features: ['lift'] }], 'only Berlin');
  assert.deepEqual(G.detail(read('fixtures/grandcity-detail.html'), '2027-01-05'), { cold: 951.15, service: 115.63, heating: 58.93, warm: 1125.71, free_from: '2027-01-05', floor: 3, year: 2017, energy: 59.9, street: 'Musterweg 1', deposit: 2853.45,
    details: { condition: 'Gepflegt', certificate: 'bedarf', energy_source: 'Fernwärme', object_no: '1000/00001/001/0001' }, tags: ['EBK', 'Aufzug', 'Dusche', 'Keller', 'Tageslichtbad'], features: ['lift', 'kitchen', 'shower', 'cellar', 'bathwin'] });
});
test('WBG Friedrichshain list and detail page', () => {
  const W = ADAPTERS.wgf;
  assert.deepEqual(W.list(read('fixtures/wgf-list.html'), 'https://wgf.berlin/services/wohnung-finden/'), [{ ext_id: 'muster-1', url: 'https://wgf.berlin/wohnungsinserat/muster-1/', plz: '10249', features: [], rooms: 1, size: 40, cold: 623, district: 1 }]);
  assert.deepEqual(W.detail(read('fixtures/wgf-detail.html'), '2027-01-05'), { cold: 623, service: 98, heating: 67.89, warm: 788, shares: 930, free_from: '2027-02-01', floors: 7, floor: 4, year: 2023, features: ['lift', 'balcony', 'shower'], street: 'Musterstraße 1', details: { floor_cover: 'Vinyl', entry_fee: '100' }, tags: [] });
});
test('Deutsche Wohnen sitemap and flat page', () => {
  const D = ADAPTERS.deuwo, xml = read('fixtures/deuwo-sitemap.xml'), page = read('fixtures/deuwo-detail.html');
  assert.deepEqual(D.list(xml), [{ ext_id: '89-1000000001', url: 'https://www.deutsche-wohnen.com/mieten/mietangebote/muster-89-1000000001', features: [] }]);
  assert.ok(D.hasList(xml)); assert.deepEqual(D.list('<urlset>\n</urlset>'), []);
  assert.deepEqual(D.detail(page, '2027-01-05'), { plz: '10315', locality: 'Friedrichsfelde', district: 2, street: 'Musterstr. 23', rooms: 3, size: 59.19, cold: 702.59, warm: 925.59, service: 153, heating: 70, deposit: 2107.77, free_from: '2027-01-23', floor: 3, year: 1959, energy: 120, energy_class: 'D', wbs: [], wbs_needed: false,
    details: { kind: 'Etagenwohnung', heating_type: 'Zentral', energy_source: 'Gas', certificate: 'bedarf', object_no: '89-1000000001' }, tags: ['Balkon', 'Bad mit Fenster', 'Mieterkeller', 'Badewanne eingemauert'], features: ['balcony', 'bath', 'cellar', 'bathwin'] });
  assert.equal(D.detail(page.replace('10315&#x20;Berlin', '01067&#x20;Dresden'), '2027-01-05'), null);
  assert.throws(() => D.detail('<html></html>', '2027-01-05'));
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
