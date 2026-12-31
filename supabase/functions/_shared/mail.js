import { DISTRICTS } from './match.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

/** A flat in one line, for emails and notifications. */
export const flatLine = lang => {
  const de = lang === 'de', L = (e, g) => de ? g : e, n = (v, x = 2) => v == null ? '?' : v.toLocaleString(de ? 'de-DE' : 'en-GB', { maximumFractionDigits: x });
  return f => f.watch ? L('Possible new offers, please check the page', 'Mögliche neue Angebote, bitte Seite prüfen') : `${n(f.rooms, 1)} ${L(f.rooms === 1 ? 'room' : 'rooms', 'Zimmer')}, ${n(f.size)} m², ${n(f.warm)} € warm, ${f.plz ?? ''} ${DISTRICTS[f.d] ?? 'Berlin'}`.replace(/ +/g, ' ');
};

/** One email with all new flats for one person. */
export function alertMail(person, flats, site) {
  const de = person.lang === 'de', L = (e, g) => de ? g : e;
  const line = flatLine(person.lang);
  const subject = flats.length === 1 ? L('New flat: ', 'Neue Wohnung: ') + line(flats[0]) : L(`${flats.length} new flats for you`, `${flats.length} neue Wohnungen für dich`);
  const items = flats.map(f => ({ f, line: line(f), wbs: f.wbsNeeded ? `WBS ${f.wbs.join(' / ')}`.trim() + L(' needed', ' nötig') : '', link: `${site}#flat-${f.id}` }));
  const foot = L('You get this email because of your alerts. Change them under Alerts on the site.', 'Du erhältst diese E-Mail wegen deiner Suchen. Ändern kannst du sie auf der Seite unter „Suchen“.');
  return {
    subject,
    text: items.map(i => `${i.line}\n${i.f.who}${i.wbs ? ', ' + i.wbs : ''}\n${i.link}`).join('\n\n') + `\n\n${foot}\n${site}`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#15192a;max-width:560px">${items.map(i => `<p style="margin:0 0 20px"><a href="${esc(i.link)}" style="color:#1f3f94;font-weight:bold">${esc(i.line)}</a><br>${esc(i.f.who)}${i.wbs ? `<br><span style="color:#a82616">${esc(i.wbs)}</span>` : ''}</p>`).join('')}<p style="font-size:13px;color:#545a6e">${esc(foot)}</p></div>`,
  };
}
/** Which flats go to this person now. Never the same flat twice; nothing older than the alert or than three days. */
export function pick(alerts, flats, sent, me, matches, now = Date.now()) {
  const due = alerts.filter(a => a.is_on && (a.freq === 'now' || !a.last_sent || now - Date.parse(a.last_sent) > 23.5 * 36e5));
  return { due, flats: flats.filter(f => !sent.has(f.id) && now - f.seen < 3 * 864e5 && due.some(a => f.seen >= Date.parse(a.created_at) && matches(f, a.filter, me, now))) };
}
