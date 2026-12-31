// Ways to send an application. The person always presses send. This site never submits anything.
import { letter } from './letter.js';

const MAIL = /^[^\s@"<>?&]+@[^\s@"<>?&]+\.[a-z]{2,}$/i;
/** Landlords whose own site gives an address for people interested in a flat (checked 31 December 2026). */
const BY_MAIL = { gewobag: 'vermietung@gewobag.de' }; // site footer: "Vermietungs-Service. Bei Interesse an einer Wohnung"
/** null = no address, or the listing asks for the form instead. */
export function mailTo(f) {
  if (/Schaltfläche|Anfrage senden|Anbieter kontaktieren/i.test(f.text ?? '')) return null;
  const to = f.det?.apply_email ?? BY_MAIL[f.landlord]; // the flat's own page names an address
  return to && MAIL.test(to) ? to : null;
}
export function mailLink(f, me, member) {
  const where = [f.street, [f.plz, 'Berlin'].filter(Boolean).join(' ')].filter(Boolean).join(', '), no = f.det?.object_no;
  const body = `${letter({ ...f, limit: null }, me, member)}\n\nWohnung: ${where}${no ? `, Objektnummer ${no}` : ''}\n${f.url}`;
  return `mailto:${mailTo(f)}?subject=${encodeURIComponent(`Interesse an der Wohnung ${where}${no ? ` (${no})` : ''}`)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
}
/** An application for what looks like the same flat, listed again. */
export const twin = (f, applied) => applied.find(x => x.id !== f.id && x.landlord === f.landlord && x.street && x.street === f.street && x.rooms === f.rooms && x.size != null && f.size != null && Math.abs(x.size - f.size) < .5) ?? null;

/** Things that may stand in the way: [true fits | false does not | null unknown, code, values]. */
export function hurdles(f, me, member) {
  const o = [], add = (ok, code, v = {}) => o.push([ok, code, v]);
  if (f.wbsNeeded) {
    add(!me.wbs ? false : f.wbs.length ? f.wbs.includes(me.wbs) : null, 'wbs', { need: f.wbs });
    // Berlin's basic rule: one room per person. Singles may have up to 50 m² in 1.5 or 2 rooms.
    if (f.rooms == null || !me.people) add(null, 'wbsRooms'); else if (f.rooms > me.people && !(me.people === 1 && f.rooms <= 2 && f.size != null && f.size <= 50)) add(false, 'wbsRooms', { rooms: f.rooms, people: me.people });
  }
  if (f.minAge) add(false, 'age', { age: f.minAge });
  if (f.type === 'coop') add(member || !f.membersOnly, member ? 'member' : f.membersOnly ? 'membersOnly' : 'join');
  const rent = f.warm ?? f.cold;
  if (me.income && rent) { const s = Math.round(rent / me.income * 100); add(s <= 33, 'income', { share: s, cold: f.warm == null }); } else add(null, 'income', { mine: !me.income });
  if (me.people && f.rooms != null) { if (me.people > f.rooms + 1) add(false, 'people', { people: me.people, rooms: f.rooms }); } else add(null, 'people', { mine: !me.people });
  return o;
}
/** Days until a SCHUFA report is older than three months. */
export function schufaDays(date, today = new Date()) {
  if (!date) return null;
  const end = new Date(date + 'T12:00:00Z'); end.setUTCMonth(end.getUTCMonth() + 3);
  return Math.floor((end - Date.parse(today.toISOString().slice(0, 10) + 'T12:00:00Z')) / 864e5);
}
/** A moment as Berlin wall-clock time, in the form that a date-and-time field uses. */
export const berlinInput = t => new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' }).slice(0, 16).replace(' ', 'T');
export function fromBerlin(v) {
  const as = Date.parse(v + 'Z'), off = t => Date.parse(berlinInput(t) + 'Z') - t, first = as - off(as);
  return new Date(as - off(first)).toISOString();
}
