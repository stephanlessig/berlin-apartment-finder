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
test('degewo list and detail page', () => {
  const list = ADAPTERS.degewo.list(read('fixtures/degewo-list.html'), 'https://www.degewo.de/immosuche', '2027-01-05');
  assert.equal(list.length, 2, 'the parking space is left out');
  assert.deepEqual(list[0], { ext_id: 'muster-eins', url: 'https://www.degewo.de/immosuche/details/muster-eins', size: 40.82, rooms: 1, warm: 1080.48, free_from: '2027-01-05', wbs_needed: false, district: 3, features: ['lift', 'step', 'shower'] });
  assert.equal(list[1].wbs_needed, true); assert.equal(list[1].free_from, '2027-05-01'); assert.equal(list[1].district, 11);
  const pages = ADAPTERS.degewo.nextPages(read('fixtures/degewo-list.html'), 'https://www.degewo.de/immosuche');
  assert.equal(pages.length, 1); assert.match(pages[0], /cHash=abc/);
  assert.deepEqual(ADAPTERS.degewo.detail(read('fixtures/degewo-detail.html'), '2027-01-05'), { plz: '12524', cold: 413.63, service: 91.87, heating: 76.63, warm: 582.13, size: 43.54, floor: 2, floors: 3, year: 2027, free_from: '2027-01-01', wbs: ['180'], wbs_needed: true, features: ['balcony', 'shower'] });
});
test('Gewobag list and detail page', () => {
  const base = 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/?objekttyp%5B%5D=wohnung', G = ADAPTERS.gewobag, html = read('fixtures/gewobag-list.html');
  const list = G.list(html, base, '2027-01-05');
  assert.equal(list.length, 2); assert.equal(G.total(html), 12);
  assert.deepEqual(list[0], { ext_id: '1111-22222-0101-0001', url: 'https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/1111-22222-0101-0001/', plz: '13599', size: 59.65, rooms: 2, warm: 912.66, free_from: '2026-12-01', district: 8, wbs: ['220'], wbs_needed: true, features: ['balcony'] });
  assert.deepEqual([list[1].plz, list[1].warm, list[1].district, list[1].free_from, list[1].wbs_needed, list[1].features], ['10825', 1250.04, 10, '2027-01-05', false, []]);
  assert.deepEqual(G.nextPages(html, base), ['https://www.gewobag.de/fuer-mietinteressentinnen/mietangebote/page/2/?objekttyp%5B0%5D=wohnung&sort-by=recent']);
  assert.deepEqual(G.detail(read('fixtures/gewobag-detail.html'), '2027-01-05'), { plz: '10825', cold: 871.24, warm: 1250.04, service: 189.4, heating: 189.4, floor: 7, year: 2026, wbs: ['160', '180', '220'], wbs_needed: true, features: ['balcony', 'lift'] });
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
