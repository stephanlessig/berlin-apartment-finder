// Runs every few minutes. Reads the listing pages of ONE landlord whose turn it is, and looks at a few landlords that have no flat at the moment.
import { ADAPTERS, robotsAllow, stillNone } from '../_shared/landlords.js';
import { addressUrl, parseStreet, pickAddress } from '../_shared/geo.js';
import { db, ok, serve } from '../_shared/run.ts';

const UA = 'Mozilla/5.0 (compatible; flat-listing-reader/1.0)';
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
async function get(url: string, more: any = {}) {
  const r = await fetch(url, { ...more, headers: { 'user-agent': UA, 'accept-language': 'de', ...more.headers }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} for ${new URL(url).pathname}`);
  return await r.text();
}

async function mayRead(base: string) {
  const robots = await fetch(new URL('/robots.txt', base), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (robots.status >= 500 || robots.ok && !robotsAllow(await robots.text(), new URL(base).pathname)) throw new Error('robots.txt does not allow reading');
}
/** A landlord whose page says that nothing is free. When it stops saying so, its page appears as one new offer. */
async function watch(d: any, l: any) {
  const log = { landlord_id: l.id, found: 0, added: 0, error: null as string | null }, now = new Date().toISOString();
  await ok(d.from('landlords').update({ last_check: now }).eq('id', l.id).select('id'));
  try {
    await mayRead(l.source_url);
    const none = stillNone(await get(l.source_url), l.watch_text), open = await ok(d.from('flats').select('id').eq('landlord_id', l.id).is('gone_at', null)) as any[];
    if (none && open.length) await ok(d.from('flats').update({ gone_at: now }).in('id', open.map(f => f.id)).select('id'));
    if (!none) {
      log.found = 1;
      if (open.length) await ok(d.from('flats').update({ last_seen: now }).in('id', open.map(f => f.id)).select('id'));
      else { await ok(d.from('flats').upsert({ landlord_id: l.id, ext_id: 'offers-' + now.slice(0, 10), url: l.source_url, details: { watch: '1' }, first_seen: now, last_seen: now, gone_at: null }, { onConflict: 'landlord_id,ext_id' }).select('id')); log.added = 1; }
    }
  } catch (e) { log.error = String((e as Error).message ?? e).slice(0, 300); }
  await ok(d.from('checks').insert(log).select('id'));
}
/** Puts flats with a full address at the right spot on the map. */
async function locate(d: any, until: number) {
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const rows = await ok(d.from('flats').select('id, street, plz, district, locality').is('gone_at', null).is('lat', null).not('street', 'is', null).or(`geo_at.is.null,geo_at.lt.${week}`).limit(40)) as any[], known = new Map<string, any>();
  for (const f of rows) {
    if (Date.now() > until) break;
    const a = parseStreet(f.street), key = f.street + f.plz; let at = known.get(key) ?? null;
    try { if (a && !known.has(key)) { await wait(300); at = pickAddress(JSON.parse(await get(addressUrl(a.no, f.plz))), a); known.set(key, at); } } catch { break; } // the service is down; the next run tries again
    await ok(d.from('flats').update({ geo_at: new Date().toISOString(), ...(at && { lat: at.lat, lng: at.lng, district: f.district ?? at.district, locality: f.locality ?? at.locality }) }).eq('id', f.id).select('id'));
  }
}

serve(async () => {
  const start = Date.now(), d = db();
  const all = await ok(d.from('landlords').select('*').eq('enabled', true)) as any[];
  const waiting = all.filter(l => !l.last_check || start - Date.parse(l.last_check) > l.every_minutes * 60000 - 30000)
    .sort((a, b) => (a.last_check ?? '') < (b.last_check ?? '') ? -1 : 1);
  for (const l of waiting.filter(l => l.watch_text).slice(0, 3)) if (Date.now() - start < 30000) await watch(d, l);
  const due = waiting.find(l => !l.watch_text);
  if (!due) { await locate(d, Date.now() + 60000); return { due: 0 }; }
  // Claimed first, so that a failing page is not asked again straight away.
  await ok(d.from('landlords').update({ last_check: new Date().toISOString() }).eq('id', due.id).select('id'));
  const log = { landlord_id: due.id, found: 0, added: 0, error: null as string | null };
  try {
    const A = (ADAPTERS as any)[due.id], base = due.source_url, today = new Date().toISOString().slice(0, 10);
    if (!A) throw new Error('no reader for this landlord');
    await mayRead(base);

    const seen = new Map<string, any>(), done = new Set<string>(), queue = [base];
    let hasList = false;
    while (queue.length && done.size < 30 && Date.now() - start < 70000) {
      const url = queue.shift()!; if (done.has(url)) continue; done.add(url);
      const html = await get(url, A.request);
      hasList ||= !!A.hasList?.(html);
      for (const f of A.list(html, base, today)) seen.set(f.ext_id, f);
      for (const n of A.nextPages(html, base)) if (!done.has(n) && !queue.includes(n)) queue.push(n);
      await wait(1000);
    }
    const complete = queue.length === 0;
    log.found = seen.size;
    const known = await ok(d.from('flats').select('id, ext_id, details_at').eq('landlord_id', due.id).is('gone_at', null)) as any[];
    // Small landlords may really have no flat. Then their page must still look as expected.
    if (!seen.size && !hasList) throw new Error('found no flats; the page may have changed');
    const old = new Map(known.map(k => [k.ext_id, k]));

    // The detail page is read for each new flat first, then again once a week. What does not fit in this run waits for the next one.
    const now = new Date().toISOString(), week = Date.now() - 7 * 864e5, age = (f: any) => { const k = old.get(f.ext_id); return !k ? -1 : k.details_at ? Date.parse(k.details_at) : 0; };
    const skip = new Set<string>((due.skip ?? []).filter((x: string) => seen.has(x)));
    const todo = [...seen.values()].filter(f => !A.detail || !skip.has(f.ext_id) && age(f) < week).sort((a, b) => age(a) - age(b));
    let read = 0, failed = '';
    for (const f of todo) {
      if (Date.now() - start > 120000 || read >= 35) break; // a free function may only compute for 2 seconds per run
      if (A.detail) await wait(read || failed ? 1000 : 0);
      if (A.detail) try {
        const more = A.detail(await get(f.url), today); read++;
        if (!more) { skip.add(f.ext_id); continue; }
        if (more.cold == null && more.warm == null) throw new Error('no rent on the flat page');
        Object.assign(f, more, { features: [...new Set([...f.features, ...more.features])] });
      } catch (e) { failed = String((e as Error).message ?? e); continue; }
      if (!due.show_media) Object.assign(f, { title: null, description: null, photos: [] });
      await ok(d.from('flats').upsert({ ...f, landlord_id: due.id, last_seen: now, gone_at: null, details_at: now }, { onConflict: 'landlord_id,ext_id' }).select('id'));
      if (!old.has(f.ext_id)) log.added++;
    }
    if (skip.size || due.skip?.length) await ok(d.from('landlords').update({ skip: [...skip] }).eq('id', due.id).select('id'));
    if (!read && failed && todo.length > 2) log.error = 'no flat page could be read: ' + failed.slice(0, 200);
    const again = known.filter(k => seen.has(k.ext_id)).map(k => k.id);
    if (again.length) await ok(d.from('flats').update({ last_seen: now }).in('id', again).select('id'));
    // "Gone" only after a full look at every page.
    const gone = known.filter(k => !seen.has(k.ext_id)).map(k => k.id);
    if (complete && gone.length) await ok(d.from('flats').update({ gone_at: now }).in('id', gone).select('id'));
    if (Date.now() - start < 100000) await locate(d, start + 125000);
  } catch (e) { log.error = String((e as Error).message ?? e).slice(0, 300); }
  await ok(d.from('checks').insert(log).select('id'));
  return log;
});
