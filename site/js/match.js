// Filter rules. Used by the website and by the alert emails, so both always agree.
// supabase/functions/_shared/match.js is a copy; tests check that they are identical.
import { PLZ, PLACES } from './places.js';

export const DISTRICTS = ['Charlottenburg-Wilmersdorf', 'Friedrichshain-Kreuzberg', 'Lichtenberg', 'Marzahn-Hellersdorf', 'Mitte', 'Neukölln', 'Pankow', 'Reinickendorf', 'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg', 'Treptow-Köpenick'];
export const FEATURES = {
  balcony: ['Balcony or terrace', 'Balkon oder Terrasse'], lift: ['Lift', 'Aufzug'], kitchen: ['Fitted kitchen', 'Einbauküche'],
  step: ['Step-free access', 'Stufenloser Zugang'], bath: ['Bathtub', 'Badewanne'], shower: ['Shower', 'Dusche'], garden: ['Garden', 'Garten'],
  cellar: ['Cellar', 'Keller'], parking: ['Parking space', 'Stellplatz'], guest: ['Guest toilet', 'Gäste-WC'],
  underfloor: ['Underfloor heating', 'Fußbodenheizung'], access: ['Low-barrier flat', 'Barrierearm'], pets: ['Pets allowed', 'Haustiere erlaubt'], bathwin: ['Bathroom with window', 'Bad mit Fenster'],
};
export const RANGES = ['warm', 'cold', 'sqm', 'size', 'rooms', 'floor', 'year', 'energy', 'deposit', 'shares'];
export const CLASSES = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const blankFilter = () => ({ q: '', type: [], who: '', r: {}, d: [], plz: '', near: '', km: '', feat: [], wbs: '', trip: '', ecl: '', noAge: false, from: '', to: '', age: '', mem: false, hideA: false, unk: true, sort: 'new' });
export const num = s => { if (s === '' || s == null) return null; const n = parseFloat(String(s).replace(',', '.')); return Number.isNaN(n) ? null : n; };

/** Database row and its landlord, in the short form the rest of the code uses. */
export function toFlat(row, landlord) {
  const n = k => row[k] == null ? null : Number(row[k]);
  return {
    id: row.id, url: row.url, landlord: row.landlord_id, who: landlord?.name ?? row.landlord_id, type: landlord?.type ?? 'priv', limit: landlord?.message_limit ?? null,
    plz: row.plz, d: row.district, rooms: n('rooms'), size: n('size'), cold: n('cold'), nk: n('service'), heat: n('heating'), warm: n('warm'), sqm: n('sqm'),
    floor: n('floor'), floors: n('floors'), year: n('year'), energy: n('energy'), shares: n('shares'), free: row.free_from, feat: row.features ?? [],
    street: row.street ?? null, locality: row.locality ?? null, deposit: n('deposit'), ecl: row.energy_class ?? null, minAge: n('min_age'), det: row.details ?? {}, tags: row.tags ?? [],
    wbsNeeded: row.wbs_needed, wbs: row.wbs ?? [], seen: Date.parse(row.first_seen),
    head: row.title ?? null, text: row.description ?? null, photos: row.photos ?? [], at: row.lat == null ? null : [row.lat, row.lng], membersOnly: !!row.members_only, watch: !!row.details?.watch,
  };
}

/** [latitude, longitude] of a Berlin postal code or a known place. */
export function locate(s) {
  s = (s || '').trim();
  if (PLZ[s]) return PLZ[s];
  const k = Object.keys(PLACES).find(p => p.toLowerCase() === s.toLowerCase());
  return k ? PLACES[k] : null;
}
export function km(a, b) {
  const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const distance = (f, p) => { const at = f.at ?? PLZ[f.plz]; return at && p ? km(at, p) : null; };

/** Does this person's WBS cover the flat? null = the landlord does not say which level is needed. */
export function wbsFits(f, wbs) {
  if (!f.wbsNeeded) return true;
  if (!wbs) return false;
  return f.wbs.length ? f.wbs.includes(wbs) : null;
}
export const isMember = (f, me) => (me.memberOf ?? []).includes(f.landlord);

/** me = { wbs, memberOf: [landlord ids], applied: Set of flat ids, since: time of the last visit, minutes: flat => travel time to the person's place } */
export function matches(f, F, me = {}, now = Date.now()) {
  F = { ...blankFilter(), ...F };
  const missing = F.unk; // flats that leave out a detail stay in, unless the person says otherwise
  if (F.q) {
    const text = [f.who, f.head, f.plz, f.street, f.locality, DISTRICTS[f.d], ...f.tags, ...f.feat.flatMap(k => FEATURES[k] ?? [])].join(' ').toLowerCase();
    if (!text.includes(F.q.trim().toLowerCase())) return false;
  }
  if (F.type.length && !F.type.includes(f.type)) return false;
  if (F.who && F.who !== f.landlord) return false;
  for (const [k, [a, b]] of Object.entries(F.r)) {
    const lo = num(a), hi = num(b);
    if (lo == null && hi == null || !RANGES.includes(k)) continue;
    if (k === 'shares' && f.type !== 'coop') continue;
    if (f[k] == null) { if (!missing) return false; continue; }
    if (lo != null && f[k] < lo || hi != null && f[k] > hi) return false;
  }
  if (F.d.length && (f.d == null ? !missing : !F.d.includes(f.d))) return false;
  const codes = F.plz.match(/\d{2,5}/g);
  if (codes && (f.plz ? !codes.some(c => f.plz.startsWith(c)) : !missing)) return false;
  const p = locate(F.near), max = num(F.km);
  if (p && max != null) { const x = distance(f, p); if (x == null ? !missing : x > max) return false; }
  if (!F.feat.every(k => f.feat.includes(k))) return false;
  if (F.ecl && (f.ecl ? CLASSES.indexOf(f.ecl) > CLASSES.indexOf(F.ecl) : !missing)) return false;
  if (F.noAge && (f.minAge || f.tags.some(t => /senior/i.test(t)))) return false;
  if (F.wbs === 'no' && f.wbsNeeded || F.wbs === 'only' && !f.wbsNeeded || F.wbs === 'mine' && wbsFits(f, me.wbs) === false) return false;
  if (F.from || F.to) {
    if (!f.free) { if (!missing) return false; } else if (F.from && f.free < F.from || F.to && f.free > F.to) return false;
  }
  const trip = num(F.trip);
  if (trip != null && me.minutes) { const m = me.minutes(f); if (m == null ? !missing : m > trip) return false; }
  if (F.age === 'visit' ? me.since && f.seen <= me.since : F.age && now - f.seen > F.age * 36e5) return false;
  if (F.mem && f.type === 'coop' && !isMember(f, me)) return false;
  if (F.hideA && me.applied?.has(f.id)) return false;
  return true;
}
export function sorted(flats, F, me = {}) {
  const p = locate(F.near), hi = v => v ?? Infinity;
  const by = { warm: f => hi(f.warm), sqm: f => hi(f.sqm), size: f => -(f.size ?? 0), km: f => hi(distance(f, p)), trip: f => hi(me.minutes?.(f)), fit: f => -(me.score?.(f) ?? -1) }[F.sort];
  const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  return [...flats].sort((a, b) => by && !(F.sort === 'km' && !p) && cmp(by(a), by(b)) || b.seen - a.seen);
}
