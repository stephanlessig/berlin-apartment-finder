// Runs every few minutes. Reads the listing pages of ONE landlord whose turn it is.
import { ADAPTERS, robotsAllow } from '../_shared/landlords.js';
import { db, ok, serve } from '../_shared/run.ts';

const UA = 'Mozilla/5.0 (compatible; flat-listing-reader/1.0)';
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
async function get(url: string) {
  const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'de' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} for ${new URL(url).pathname}`);
  return await r.text();
}

serve(async () => {
  const start = Date.now(), d = db();
  const all = await ok(d.from('landlords').select('*').eq('enabled', true)) as any[];
  const due = all.filter(l => !l.last_check || start - Date.parse(l.last_check) > l.every_minutes * 60000 - 30000)
    .sort((a, b) => (a.last_check ?? '') < (b.last_check ?? '') ? -1 : 1)[0];
  if (!due) return { due: 0 };
  // Claimed first, so that a failing page is not asked again straight away.
  await ok(d.from('landlords').update({ last_check: new Date().toISOString() }).eq('id', due.id).select('id'));
  const log = { landlord_id: due.id, found: 0, added: 0, error: null as string | null };
  try {
    const A = (ADAPTERS as any)[due.id], base = due.source_url, today = new Date().toISOString().slice(0, 10);
    if (!A) throw new Error('no reader for this landlord');
    const robots = await fetch(new URL('/robots.txt', base), { headers: { 'user-agent': UA } });
    if (robots.status >= 500 || robots.ok && !robotsAllow(await robots.text(), new URL(base).pathname)) throw new Error('robots.txt does not allow reading');

    const seen = new Map<string, any>(), done = new Set<string>(), queue = [base];
    let hasList = false;
    while (queue.length && done.size < 30 && Date.now() - start < 70000) {
      const url = queue.shift()!; if (done.has(url)) continue; done.add(url);
      const html = await get(url);
      hasList ||= !!A.hasList?.(html);
      for (const f of A.list(html, base, today)) seen.set(f.ext_id, f);
      for (const n of A.nextPages(html, base)) if (!done.has(n) && !queue.includes(n)) queue.push(n);
      await wait(1000);
    }
    const complete = queue.length === 0;
    log.found = seen.size;
    const known = await ok(d.from('flats').select('id, ext_id, plz').eq('landlord_id', due.id).is('gone_at', null)) as any[];
    // Small landlords may really have no flat. Then their page must still look as expected.
    if (!seen.size && !hasList) throw new Error('found no flats; the page may have changed');
    const old = new Map(known.map(k => [k.ext_id, k]));

    // The detail page is read once for each new flat. What does not fit in this run waits for the next one.
    const now = new Date().toISOString(), fresh = [...seen.values()].filter(f => !old.has(f.ext_id));
    for (const f of fresh) {
      if (Date.now() - start > 120000) break;
      try { const more = A.detail(await get(f.url), today); Object.assign(f, more, { features: [...new Set([...f.features, ...more.features])] }); }
      catch { continue; }
      await ok(d.from('flats').upsert({ ...f, landlord_id: due.id, last_seen: now, gone_at: null }, { onConflict: 'landlord_id,ext_id' }).select('id'));
      log.added++;
      await wait(1000);
    }
    const again = known.filter(k => seen.has(k.ext_id)).map(k => k.id);
    if (again.length) await ok(d.from('flats').update({ last_seen: now }).in('id', again).select('id'));
    // "Gone" only after a full look at every page.
    const gone = known.filter(k => !seen.has(k.ext_id)).map(k => k.id);
    if (complete && gone.length) await ok(d.from('flats').update({ gone_at: now }).in('id', gone).select('id'));
  } catch (e) { log.error = String((e as Error).message ?? e).slice(0, 300); }
  await ok(d.from('checks').insert(log).select('id'));
  return log;
});
