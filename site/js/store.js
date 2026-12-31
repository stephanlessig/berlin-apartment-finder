// Reads and writes the database. Access rules are enforced there, not here.
import { toFlat } from './match.js';

const ok = r => { if (r.error) throw r.error; return r.data; };
const MARK = { saved: 'saved', hidden: 'hidden' };

export function realStore(config, onRecovery) {
  const sb = window.supabase.createClient(config.supabaseUrl, config.supabaseKey);
  sb.auth.onAuthStateChange(e => { if (e === 'PASSWORD_RECOVERY') onRecovery(); });
  const d = { flats: [], landlords: [], alerts: [], apps: [], saved: [], hidden: [], me: null, people: null, checks: null, messages: null, shares: [], others: [], devices: [] };
  let uid = null;
  /** Start of the time that counts as new. A visit ends after half an hour without the site. */
  async function visit(p) {
    const now = Date.now(), last = p.visit_at && Date.parse(p.visit_at), again = !last || now - last > 18e5;
    ok(await sb.from('profiles').update({ visit_at: new Date(now).toISOString(), ...(again ? { visit_before: p.visit_at } : {}) }).eq('id', uid));
    const from = again ? p.visit_at : p.visit_before; return from ? Date.parse(from) : null;
  }
  const store = {
    data: d,
    async start() { const { session } = ok(await sb.auth.getSession()); uid = session?.user.id ?? null; return !!uid; },
    async signIn(email, password) { uid = ok(await sb.auth.signInWithPassword({ email, password })).user.id; },
    /** True when the person can go straight in, false when an email has to be confirmed first. */
    async signUp(email, password) { const r = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })); uid = r.session?.user.id ?? null; return !!uid; },
    async signOut() { await sb.auth.signOut({ scope: 'local' }); uid = null; },
    async forgot(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    async password(password) { ok(await sb.auth.updateUser({ password })); },
    async load() {
      const [p, l, a, ap, m, sh, ot, dev] = (await Promise.all([
        
        sb.from('profiles').select('*').eq('id', uid).single(), sb.from('landlords').select('*'), sb.from('alerts').select('*').order('id', { ascending: false }),
        sb.from('applications').select('*').order('created_at', { ascending: false }), sb.from('marks').select('*'),
        sb.from('shares').select('*').order('id', { ascending: false }).limit(200), sb.rpc('people'), sb.from('push_devices').select('endpoint'),
      ])).map(ok);
      d.me = { email: p.email, owner: p.is_owner, lang: p.lang, name: p.name, phone: p.phone, people: p.people, income: p.income, wbs: p.wbs, message: p.message, memberOf: p.member_of, schufaDate: p.schufa_date, schufaFile: await store.schufa(), wishes: p.wishes, since: await visit(p) };
      d.others = ot; d.devices = dev.map(x => x.endpoint);
      d.shares = sh.map(x => ({ id: x.id, mine: x.from_id === uid, from: x.from_name, to: x.to_id, flat: x.flat_id, note: x.note, at: Date.parse(x.created_at), seen: !!x.seen_at }));
      d.landlords = l;
      d.alerts = a.map(x => ({ id: x.id, name: x.name, filter: x.filter, on: x.is_on, freq: x.freq }));
      d.apps = ap.map(x => ({ id: x.flat_id, st: x.status, at: Date.parse(x.created_at), note: x.note, viewing_at: x.viewing_at }));
      d.saved = m.filter(x => x.kind === MARK.saved).map(x => x.flat_id); d.hidden = m.filter(x => x.kind === MARK.hidden).map(x => x.flat_id);
      const by = new Map(l.map(x => [x.id, x])), rows = [];
      for (let from = 0; ; from += 1000) { const page = ok(await sb.from('flats').select('*').is('gone_at', null).order('id').range(from, from + 999)); rows.push(...page); if (page.length < 1000) break; }
      // Flats that are gone stay visible where the person applied for or saved them.
      const extra = [...new Set([...d.apps.map(x => x.id), ...d.saved, ...d.shares.map(x => x.flat)])].filter(id => !rows.some(r => r.id === id));
      if (extra.length) rows.push(...ok(await sb.from('flats').select('*').in('id', extra)));
      d.flats = rows.map(r => ({ ...toFlat(r, by.get(r.landlord_id)), gone: !!r.gone_at }));
      if (d.me.owner) {
        d.people = ok(await sb.from('invites').select('*').order('created_at'));
        d.checks = ok(await sb.from('checks').select('*').order('id', { ascending: false }).limit(5));
        if (config.contactForm) d.messages = ok(await sb.from('messages').select('*').order('id', { ascending: false }).limit(200)).map(m => ({ ...m, at: Date.parse(m.created_at), done: !!m.done_at }));
      }
    },
    async claimMap() { try { return ok(await sb.rpc('claim_map_load')) === true; } catch { return false; } },
    async saveProfile(p) {
      const { memberOf, schufaDate, ...row } = p; if (memberOf) row.member_of = memberOf; if (schufaDate !== undefined) row.schufa_date = schufaDate;
      ok(await sb.from('profiles').update(row).eq('id', uid)); Object.assign(d.me, p);
    },
    // The SCHUFA file sits in a private folder that only this account can open.
    async schufa() { const r = await sb.storage.from('documents').list(uid, { sortBy: { column: 'created_at', order: 'desc' } }), x = r.data?.[0]; return x ? { path: `${uid}/${x.name}`, at: Date.parse(x.created_at), size: x.metadata?.size ?? null } : null; },
    async setSchufa(file) {
      const box = sb.storage.from('documents'), old = ok(await box.list(uid)), type = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }[file.type];
      ok(await box.upload(`${uid}/schufa-${Date.now()}.${type}`, file, { contentType: file.type }));
      if (old.length) ok(await box.remove(old.map(x => `${uid}/${x.name}`)));
      d.me.schufaFile = await store.schufa();
    },
    async getSchufa() { return ok(await sb.storage.from('documents').download(d.me.schufaFile.path)); },
    async delSchufa() { const box = sb.storage.from('documents'), old = ok(await box.list(uid)); if (old.length) ok(await box.remove(old.map(x => `${uid}/${x.name}`))); d.me.schufaFile = null; },
    async addAlert(a) { const x = ok(await sb.from('alerts').insert({ name: a.name, filter: a.filter, is_on: a.on, freq: a.freq }).select().single()); d.alerts.unshift({ ...a, id: x.id }); },
    async setAlert(id, p) { const { on, ...r } = p; ok(await sb.from('alerts').update(on == null ? r : { ...r, is_on: on }).eq('id', id)); Object.assign(d.alerts.find(a => a.id === id), p); },
    async delAlert(id) { ok(await sb.from('alerts').delete().eq('id', id)); d.alerts = d.alerts.filter(a => a.id !== id); },
    async addApp(id) { ok(await sb.from('applications').insert({ flat_id: id })); d.apps.unshift({ id, st: 0, at: Date.now(), note: '' }); },
    async setApp(id, p) { const { st, ...r } = p; ok(await sb.from('applications').update(st == null ? r : { ...r, status: st }).eq('flat_id', id)); Object.assign(d.apps.find(a => a.id === id), p); },
    async delApp(id) { ok(await sb.from('applications').delete().eq('flat_id', id)); d.apps = d.apps.filter(a => a.id !== id); },
    async mark(id, kind, on) {
      ok(on ? await sb.from('marks').insert({ flat_id: id, kind }) : await sb.from('marks').delete().eq('flat_id', id).eq('kind', kind));
      d[kind] = d[kind].filter(x => x !== id); if (on) d[kind].push(id);
    },
    /** Contact form. Works without an account. */
    async send(m) { ok(await sb.rpc('send_message', m)); },
    async setMessage(id, done) { ok(await sb.from('messages').update({ done_at: done ? new Date().toISOString() : null }).eq('id', id)); d.messages.find(m => m.id === id).done = done; },
    async delMessage(id) { ok(await sb.from('messages').delete().eq('id', id)); d.messages = d.messages.filter(m => m.id !== id); },
    async stay() { if (uid) await sb.from('profiles').update({ visit_at: new Date().toISOString() }).eq('id', uid); },
    async pushKey() { return ok(await sb.rpc('push_public_key')); },
    async addDevice(x) { ok(await sb.rpc('add_push_device', x)); d.devices.push(x.endpoint); },
    async delDevice(endpoint) { ok(await sb.from('push_devices').delete().eq('endpoint', endpoint)); d.devices = d.devices.filter(x => x !== endpoint); },
    async share(to, flat, note) { const x = ok(await sb.from('shares').insert({ to_id: to, flat_id: flat, note }).select().single()); d.shares.unshift({ id: x.id, mine: true, from: x.from_name, to, flat, note, at: Date.now(), seen: false }); },
    async seenShare(id) { ok(await sb.from('shares').update({ seen_at: new Date().toISOString() }).eq('id', id)); d.shares.find(x => x.id === id).seen = true; },
    async delShare(id) { ok(await sb.from('shares').delete().eq('id', id)); d.shares = d.shares.filter(x => x.id !== id); },
    async invite(email) { const x = ok(await sb.from('invites').insert({ email }).select().single()); d.people.push(x); },
    async uninvite(email) { ok(await sb.from('invites').delete().eq('email', email)); d.people = d.people.filter(p => p.email !== email); },
  };
  return store;
}
