// Runs every few minutes. Sends new matches and shared flats to the devices that asked for notifications.
import { matches, toFlat } from '../_shared/match.js';
import { flatLine, pick } from '../_shared/mail.js';
import { schufaDays } from '../_shared/apply.js';
import { flatMessage, newKey, push } from '../_shared/push.js';
import { place, travelTo, useNetwork } from '../_shared/transit.js';
import { PLZ } from '../_shared/places.js';
import { db, ok, serve } from '../_shared/run.ts';

const CONTACT = 'https://berlinapartmentfinder.de/';
serve(async () => {
  const d = db();
  let { data: key, error } = await d.rpc('push_key');
  if (error) throw new Error(error.message);
  if (!key) { await d.rpc('set_push_key', { given: await newKey() }); key = await ok(d.rpc('push_key')); }
  const devices = await ok(d.from('push_devices').select('*')) as any[];
  if (!devices.length) return { devices: 0 };
  const since = new Date(Date.now() - 3 * 864e5).toISOString(), ids = [...new Set(devices.map(x => x.user_id))];
  const [people, invites, landlords, rows, alerts, sends, apps, marks, shares] = await Promise.all([
    ok(d.from('profiles').select('id, email, lang, wbs, member_of, wishes, name, schufa_date, schufa_told').in('id', ids)), ok(d.from('invites').select('email')), ok(d.from('landlords').select('*')),
    ok(d.from('flats').select('*').is('gone_at', null).gte('first_seen', since)), ok(d.from('alerts').select('*').eq('is_on', true).in('user_id', ids)),
    ok(d.from('push_sends').select('user_id, flat_id').in('user_id', ids)), ok(d.from('applications').select('user_id, flat_id, viewing_at, viewing_told').in('user_id', ids)),
    ok(d.from('marks').select('user_id, flat_id').eq('kind', 'hidden').in('user_id', ids)), ok(d.from('shares').select('id, to_id, flat_id, from_name').is('notified_at', null).in('to_id', ids)),
  ]) as any[][];
  const by = new Map(landlords.map(l => [l.id, l])), flats = rows.map(r => toFlat(r, by.get(r.landlord_id)));
  const invited = new Set(invites.map(i => i.email)), of = (list: any[], id: string) => list.filter(x => x.user_id === id).map(x => x.flat_id);
  let sent = 0, failed = 0, network: Promise<unknown> | null = null;
  const deliver = async (list: any[], message: unknown) => {
    const r = await Promise.all(list.map(async x => {
      const how = await push(x, message, key, CONTACT).catch(() => 'failed');
      if (how === 'gone') await d.from('push_devices').delete().eq('id', x.id);
      return how;
    }));
    sent += r.filter(x => x === 'sent').length; failed += r.filter(x => x === 'failed').length;
  };
  for (const p of people.filter(p => invited.has(p.email))) {
    const mine = devices.filter(x => x.user_id === p.id), L = (e: string, g: string) => p.lang === 'de' ? g : e;
    const fresh = mine.filter(x => !x.greeted);
    if (fresh.length) {
      await ok(d.from('push_devices').update({ greeted: true }).in('id', fresh.map(x => x.id)).select('id'));
      await deliver(fresh, { title: L('Notifications work', 'Benachrichtigungen funktionieren'), body: L('You will hear about new flats that match your alerts.', 'Du erfährst von neuen Wohnungen, die zu deinen Suchen passen.'), url: '#', tag: 'hello' });
    }
    for (const s of shares.filter(s => s.to_id === p.id)) {
      await ok(d.from('shares').update({ notified_at: new Date().toISOString() }).eq('id', s.id).select('id'));
      await deliver(mine, { title: L(`${s.from_name} shared a flat with you`, `${s.from_name} hat eine Wohnung mit dir geteilt`), body: L('Tap to see it.', 'Tippe, um sie zu sehen.'), url: `#flat-${s.flat_id}`, tag: 'share-' + s.id });
    }
    for (const a of apps.filter(a => a.user_id === p.id && a.viewing_at && !a.viewing_told)) {
      const left = Date.parse(a.viewing_at) - Date.now(); if (left < 0 || left > 864e5) continue;
      await ok(d.from('applications').update({ viewing_told: new Date().toISOString() }).eq('user_id', p.id).eq('flat_id', a.flat_id).select('flat_id'));
      const t = new Date(a.viewing_at).toLocaleString(L('en-GB', 'de-DE'), { timeZone: 'Europe/Berlin', weekday: 'long', hour: '2-digit', minute: '2-digit' });
      await deliver(mine, { title: L(`Viewing on ${t}`, `Besichtigung: ${t}`), body: L('Tap to see the flat and its address.', 'Tippe, um Wohnung und Adresse zu sehen.'), url: `#flat-${a.flat_id}`, tag: 'viewing-' + a.flat_id });
    }
    const days = schufaDays(p.schufa_date);
    if (days != null && days >= 0 && days <= 14 && p.schufa_told !== p.schufa_date) {
      await ok(d.from('profiles').update({ schufa_told: p.schufa_date }).eq('id', p.id).select('id'));
      await deliver(mine, { title: L('Your SCHUFA report is getting old', 'Deine SCHUFA-Auskunft wird alt'), body: L(`In ${days} days it will be 3 months old. Many landlords ask for a newer one.`, `In ${days} Tagen ist sie 3 Monate alt. Viele Vermieter verlangen eine neuere.`), url: '#', tag: 'schufa' });
    }
    const own = alerts.filter(a => a.user_id === p.id).map(a => ({ ...a, last_sent: a.last_pushed }));
    if (!own.length) continue;
    const applied = new Set(of(apps, p.id)), skip = new Set([...of(sends, p.id), ...applied, ...of(marks, p.id)]), start = Math.min(...mine.map(x => Date.parse(x.created_at)));
    const me: any = { wbs: p.wbs, memberOf: p.member_of, applied };
    if (p.wishes?.work && own.some(a => a.filter?.trip)) {
      network ??= fetch(new URL('../../../site/data/transit.json', import.meta.url)).then(r => r.json()).then(useNetwork);
      try { await network; const goal = place(p.wishes.work); if (goal) { const t = travelTo(goal); me.minutes = (f: any) => t(f.at ?? (PLZ as any)[f.plz]); } } catch { network = null; }
      if (!me.minutes) { console.error('no travel times'); continue; } // better late than wrong
    }
    const { due, flats: found }: { due: any[]; flats: any[] } = pick(own, flats.filter(f => f.seen >= start), skip, me, matches);
    if (!found.length) continue;
    // Noted before sending: a crash can lose one message, but can never repeat one.
    await ok(d.from('push_sends').insert(found.map(f => ({ user_id: p.id, flat_id: f.id }))).select('flat_id'));
    await ok(d.from('alerts').update({ last_pushed: new Date().toISOString() }).in('id', due.map(a => a.id)).select('id'));
    await deliver(mine, flatMessage(p.lang, found, flatLine(p.lang)));
  }
  return { devices: devices.length, sent, failed };
});
