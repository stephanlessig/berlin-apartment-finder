// Runs every few minutes. Sends new matches by email through Brevo.
// Without BREVO_API_KEY it does nothing, so it can be deployed before Brevo is ready.
import { matches, toFlat } from '../_shared/match.js';
import { alertMail, pick } from '../_shared/mail.js';
import { db, ok, serve } from '../_shared/run.ts';

serve(async () => {
  const key = Deno.env.get('BREVO_API_KEY'), from = Deno.env.get('MAIL_FROM'), site = Deno.env.get('SITE_URL');
  if (!key || !from || !site) return { skipped: 'email is not connected yet' };
  const d = db(), since = new Date(Date.now() - 3 * 864e5).toISOString();
  const [people, invites, landlords, rows, alerts, sends, apps, marks] = await Promise.all([
    ok(d.from('profiles').select('id, email, lang, wbs, member_of')), ok(d.from('invites').select('email')), ok(d.from('landlords').select('*')),
    ok(d.from('flats').select('*').is('gone_at', null).gte('first_seen', since)), ok(d.from('alerts').select('*').eq('is_on', true)),
    ok(d.from('alert_sends').select('user_id, flat_id').gte('sent_at', new Date(Date.now() - 4 * 864e5).toISOString())),
    ok(d.from('applications').select('user_id, flat_id')), ok(d.from('marks').select('user_id, flat_id').eq('kind', 'hidden')),
  ]) as any[][];
  const by = new Map(landlords.map(l => [l.id, l])), flats = rows.map(r => toFlat(r, by.get(r.landlord_id)));
  const invited = new Set(invites.map(i => i.email)), of = (list: any[], id: string) => list.filter(x => x.user_id === id).map(x => x.flat_id);
  let mails = 0, failed = 0;
  for (const p of people.filter(p => invited.has(p.email))) {
    const applied = new Set(of(apps, p.id)), skip = new Set([...of(sends, p.id), ...applied, ...of(marks, p.id)]);
    const { due, flats: found }: { due: any[]; flats: any[] } = pick(alerts.filter(a => a.user_id === p.id), flats, skip, { wbs: p.wbs, memberOf: p.member_of, applied }, matches);
    if (!found.length) continue;
    // Noted before sending: a crash can lose one email, but can never repeat one.
    const noted = found.map(f => ({ user_id: p.id, flat_id: f.id }));
    await ok(d.from('alert_sends').insert(noted).select('flat_id'));
    const m = alertMail(p, found, site);
    let sent = false;
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ sender: { email: from, name: 'Berlin Apartment Finder' }, to: [{ email: p.email }], subject: m.subject, textContent: m.text, htmlContent: m.html }),
      });
      sent = r.ok;
      if (!r.ok) { console.error('Brevo answered', r.status); await ok(d.from('alert_sends').delete().eq('user_id', p.id).in('flat_id', found.map(f => f.id)).select('flat_id')); }
    } catch (e) { console.error('sending failed', (e as Error).name); }
    if (sent) { mails++; await ok(d.from('alerts').update({ last_sent: new Date().toISOString() }).in('id', due.map(a => a.id)).select('id')); } else failed++;
  }
  return { mails, failed };
});
