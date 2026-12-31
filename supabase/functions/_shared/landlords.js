// Reads the public listing pages of each landlord. Pure functions, so they can be tested without a network.
// Photos are only linked, not copied. Photos and descriptions are dropped later for landlords whose terms ask for consent (landlords.show_media).

const ENT = { nbsp: ' ', euro: '€', sup2: '²', amp: '&', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', quot: '"', lt: '<', gt: '>', ndash: '–', shy: '', bdquo: '„', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', deg: '°', eacute: 'é', middot: '·', mdash: '—', laquo: '«', raquo: '»', apos: "'", rsquo: '’', lsquo: '‘', sbquo: '‚' };
export const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m);
const bare = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
export const text = html => decode(bare(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** Every piece of text between two tags, so that a label is followed by its value. */
export const cells = html => bare(html).replace(/<!--[\s\S]*?-->/g, ' ').split(/<[^>]+>/).map(s => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
/** Text with its paragraphs. */
const prose = html => { const t = decode(bare(html).replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').replace(/<br\s*\/?>|<\/(?:p|li|h\d|div)>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); return t ? t.slice(0, 5900) : null; };
/** The part between two markers, without them. */
const between = (s, a, b) => { const i = s.search(a); if (i < 0) return ''; const rest = s.slice(i).replace(a, ''), j = b ? rest.search(b) : -1; return j < 0 ? rest.slice(0, 20000) : rest.slice(0, j); };
/** Photos stay on the landlord's server. Only their address and caption are kept. */
const photos = (list, base) => { const m = new Map(); for (const [u, t] of list) { let h; try { h = new URL(decode(u), base); } catch { continue; } if (h.protocol === 'https:' && !m.has(h.href)) m.set(h.href, decode(t ?? '').trim().slice(0, 80)); } return [...m].slice(0, 20).map(([u, t]) => t ? { u, t } : { u }); };
const heading = html => { const t = text(html ?? '').slice(0, 190); return t || null; };
const cellAfter = (c, label) => { const i = c.findIndex(x => x.replace(/:$/, '') === label); return i < 0 ? null : c[i + 1] ?? null; };
/** German number: 1.234,56 */
export const de = s => { if (s == null) return null; const n = parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isNaN(n) ? null : n; };
const N = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d{1,2}(?!\\d))?)';
const after = (t, label, unit = '') => de(t.match(new RegExp(label + '[^\\d]{0,12}' + N + '\\s*' + unit, 'i'))?.[1]);
const isoDate = (t, label, today) => {
  const m = t.match(new RegExp(label + '\\s*:?\\s*(?:(\\d{2})\\.(\\d{2})\\.(\\d{4})|(sofort))', 'i'));
  return !m ? null : m[4] ? today : `${m[3]}-${m[2]}-${m[1]}`;
};
const FEAT = { balcony: /balkon|loggia|terrasse/i, lift: /aufzug|fahrstuhl/i, kitchen: /einbauküche|\bEBK\b/i, step: /barrierefrei|stufenlos/i, bath: /badewanne/i, shower: /dusche/i, garden: /garten/i, cellar: /keller/i, parking: /stellplatz|tiefgarage/i, guest: /gäste-?wc/i, underfloor: /fu(?:ß|ss)bodenheizung/i, pets: /haustiere erlaubt/i, access: /barrierearm/i, bathwin: /bad mit fenster|tageslichtbad/i };

const LOCALITY = { 0: 'Charlottenburg|Wilmersdorf|Schmargendorf|Grunewald|Westend|Halensee', 1: 'Friedrichshain|Kreuzberg', 2: 'Lichtenberg|Friedrichsfelde|Karlshorst|Hohenschönhausen|Fennpfuhl|Rummelsburg|Malchow|Wartenberg|Falkenberg', 3: 'Marzahn|Hellersdorf|Biesdorf|Kaulsdorf|Mahlsdorf', 4: 'Mitte|Wedding|Gesundbrunnen|Moabit|Tiergarten|Hansaviertel', 5: 'Neukölln|Britz|Buckow|Rudow|Gropiusstadt', 6: 'Pankow|Prenzlauer Berg|Weißensee|Buch|Karow|Niederschönhausen|Heinersdorf|Blankenburg|Rosenthal|Wilhelmsruh|Französisch Buchholz', 7: 'Reinickendorf|Tegel|Wittenau|Waidmannslust|Hermsdorf|Frohnau|Lübars|Märkisches Viertel|Borsigwalde|Heiligensee|Konradshöhe', 8: 'Spandau|Staaken|Siemensstadt|Haselhorst|Hakenfelde|Falkenhagener Feld|Wilhelmstadt|Gatow|Kladow', 9: 'Steglitz|Zehlendorf|Lichterfelde|Lankwitz|Dahlem|Nikolassee|Wannsee', 10: 'Tempelhof|Schöneberg|Mariendorf|Marienfelde|Lichtenrade|Friedenau', 11: 'Treptow|Köpenick|Altglienicke|Adlershof|Baumschulenweg|Bohnsdorf|Friedrichshagen|Grünau|Johannisthal|Müggelheim|Niederschöneweide|Oberschöneweide|Plänterwald|Rahnsdorf|Schmöckwitz' };
/** District number from a locality name such as "Marzahn Mitte". The longest name wins, "Mitte" only alone. */
export function districtOf(name) {
  let best = null, len = 0;
  for (const [d, names] of Object.entries(LOCALITY)) for (const n of names.split('|')) {
    if (n === 'Mitte' ? name.trim() === 'Mitte' : new RegExp(`(^|[^a-zäöüß])${n}`, 'i').test(name)) if (n.length > len) { best = +d; len = n.length; }
  }
  return best;
}

const wbsOf = t => [...new Set([...t.matchAll(/(?:WBS|Wohnberechtigungsschein)\D{0,12}((?:1[046]0|180|220)(?:(?:\s*(?:,|\/|und|oder|bis)\s*)(?:1[046]0|180|220))*)/gi)].flatMap(m => m[1].match(/\d{3}/g)))];
const featuresIn = t => Object.keys(FEAT).filter(k => FEAT[k].test(t));
/** The landlord's own feature labels. "kein barrierearmer Zugang" is kept as a label, but is not a feature. */
const tagsOf = list => { const tags = [...new Set(list.map(s => s.trim()).filter(s => s && s.length <= 90))].slice(0, 40); return { tags, features: featuresIn(tags.filter(s => !/^(?:kein|nicht|ohne)/i.test(s)).join(' | ')) }; };
const minAge = t => { const n = +(t.match(/\bab (?:dem )?(\d{2})\.? (?:Jahren|Jahre\b|Lebensjahr)/i)?.[1] ?? 0); return n >= 40 && n <= 80 ? n : null; };
const energyClass = s => s?.match(/^\s*(A\+|[A-H])\s*$/)?.[1] ?? null;
/** The address a listing gives for enquiries. Kept with the flat, never in this repository. */
const mailIn = html => decode((html ?? '').slice(0, 3000)).match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i)?.[0] ?? null;
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && v !== '-').map(([k, v]) => [k, String(v).slice(0, 120)]));
const certificate = s => /bedarf/i.test(s ?? '') ? 'bedarf' : /verbrauch/i.test(s ?? '') ? 'verbrauch' : null;
const STREET = '([A-ZÄÖÜ][\\wÄÖÜäöüß.\\- ]{2,60}? \\d{1,4} ?[a-zA-Z]?(?:[-/ ]+\\d{1,4} ?[a-zA-Z]?)?)';
export const gewobag = {
  nextPages(html, base) {
    const all = [...html.matchAll(/href="([^"]*\/mietangebote\/page\/\d+\/[^"]*)"/g)].map(m => new URL(m[1].replace(/&(?:amp|#0?38);/g, '&'), base).href.split('#')[0]);
    return [...new Set(all)].filter(u => u.startsWith(new URL(base).origin + '/'));
  },
  list(html, base, today) {
    const out = [];
    for (const card of html.split(/<article[^>]*angebot-big-box/).slice(1)) {
      const link = card.match(/href="([^"]*\/mietangebote\/(\d{4}-\d{5}-\d{4}-\d{4})\/)"/), all = text('<a ' + card.split('</article>')[0]);
      const at = all.match(/(1[0-4]\d{3})\s+Berlin(?:\s*\/\s*([A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?))?/);
      if (!link || !at) continue;
      const [title, traits = ''] = all.slice(at.index).split('besondere Eigenschaften'), f = { ext_id: link[2], url: new URL(link[1], base).href, plz: at[1] };
      f.size = de(title.match(new RegExp(N + '\\s*m²'))?.[1]);
      f.rooms = de(title.match(new RegExp(N + '\\s*Zimmer\\s*\\|'))?.[1]);
      f.warm = after(title, 'Gesamtmiete', '(?:€|Euro)');
      f.free_from = isoDate(title, 'Frei ab', today);
      f.district = at[2] ? districtOf(at[2]) : null;
      f.wbs = [...new Set([...wbsOf(title), ...[...card.matchAll(/gw-pictogram--wbs(\d{3})/g)].map(m => m[1])])];
      f.wbs_needed = f.wbs.length > 0 || /gw-pictogram--wbs/.test(card) || /WBS[^.!?]{0,40}(?:erforderlich|nötig|notwendig)|mit WBS/i.test(title);
      f.features = [...new Set([...featuresIn(traits), .../mit[^.!?]{0,40}(?:Balkon|Terrasse)/i.test(title) ? ['balcony'] : []])];
      if (f.size && f.rooms) out.push(f);
    }
    return out;
  },
  detail(page, today) {
    // The pages have 400 KB. Only the heading and the part with the facts are worked through, because processing time is limited.
    const i = page.indexOf('details-price'), html = i < 0 ? page : (page.match(/<h1[\s\S]*?<\/h1>[\s\S]{0,300}/)?.[0] ?? '') + ' <p class="' + page.slice(i, i + 40000);
    const t = text(html), f = {}, put = (k, v) => { if (v != null) f[k] = v; };
    put('cold', after(t, 'Grundmiete')); put('warm', after(t, 'Gesamtmiete'));
    put('service', after(t, 'Betriebskosten kalt')); put('heating', after(t, 'Betriebskosten warm'));
    const fl = t.match(/Etage\s*:?\s*(EG|Erdgeschoss|\d+)/i); if (fl) f.floor = /\d/.test(fl[1]) ? +fl[1] : 0;
    put('year', +(t.match(/Baujahr\s*:?\s*(1[89]\d\d|20\d\d)/)?.[1]) || null);
    put('energy', after(t, 'Energiekennwert', 'kWh'));
    const w = wbsOf(t.split(/Hinweis zu Ihrem Schutz/)[0]); if (w.length) { f.wbs = w; f.wbs_needed = true; }
    const c = cells(html), at = l => cellAfter(c, l), box = html.match(/Merkmale<[\s\S]*?<\/table>/)?.[0] ?? '';
    put('street', at('Anschrift')?.match(new RegExp('^' + STREET + ','))?.[1]); put('locality', at('Bezirk/Ortsteil')?.split('/').pop().trim());
    put('deposit', after(t, 'Kaution')); put('energy_class', energyClass(at('Energieeffizienzklasse')));
    put('min_age', minAge(t.split(/Grundriss|Mietpreis/)[0]) ?? minAge(t.split(/Hinweis zu Ihrem Schutz/)[0]));
    f.details = clean({ kind: at('Beschreibung'), certificate: certificate(at('Energieausweistyp')), energy_source: at('Energieträger'), object_no: at('Objektnummer') });
    Object.assign(f, tagsOf([...box.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(m => text(m[1]))));
    put('title', heading(page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1])); put('description', prose(between(html, /id="objektbeschreibung"[^>]*>[^<]*<\/h3>/, /<h3|<\/div>/)));
    const head = i < 0 ? page : page.slice(page.indexOf('<h1'), i);
    f.photos = photos([...head.matchAll(/<img src="([^"]*\/gewo-immo-media\/[^"]+)"(?: alt="([^"]*)")?/g)].map(m => [m[1], m[2]]), 'https://www.gewobag.de/').sort((a, b) => (a.t === 'Grundriss') - (b.t === 'Grundriss'));
    return f;
  },
};
export const grandcity = {
  nextPages: () => [],
  hasList: html => /Wohnungen in Berlin mieten/.test(html),
  list(html, base) {
    const out = [];
    for (const card of html.split(/<div class="[^"]*each-real-estate-item"/).slice(1)) {
      const data = k => card.match(new RegExp(`data-${k}="\\s*([^"]*?)\\s*"`))?.[1], t = text('<a ' + card.split('info-cta')[0]);
      if (data('city') !== 'Berlin' || data('category') !== 'Wohnung' || !data('nice-url')) continue;
      const f = { ext_id: data('nice-url').split('/').pop(), url: new URL(data('nice-url'), base).href, plz: card.match(/,\s*(1[0-4]\d{3})\s+Berlin/)?.[1] ?? null };
      f.cold = parseFloat(data('price')) || null;
      f.size = after(t, 'Fläche'); f.rooms = after(t, 'Zimmer(?=\\s+\\d)');
      f.features = featuresIn(t.split(/Fläche/)[1] ?? '');
      if (f.size && f.rooms) out.push(f);
    }
    return out;
  },
  detail(html, today) {
    const t = text(html).split('Haben Sie Fragen oder Interesse')[0], c = text(html).match(/Kosten Kaltmiete([\s\S]*?)Lage /)?.[0] ?? '', f = {}, put = (k, v) => { if (v != null) f[k] = v; };
    put('cold', after(c, 'Kaltmiete')); put('service', after(c, 'Nebenkosten')); put('heating', after(c, 'Heizkosten')); put('warm', after(c, 'Gesamtmiete'));
    put('free_from', isoDate(t, 'Verfügbar ab:', today));
    const fl = t.match(/Fläche\s+(\d+)\.\s*Stock/); if (fl) f.floor = +fl[1];
    put('year', +(c.match(/Baujahr\s*(1[89]\d\d|20\d\d)/)?.[1]) || null); put('energy', after(c, 'Energieverbrauchskennwert', 'kWh'));
    const w = wbsOf(c); if (w.length) { f.wbs = w; f.wbs_needed = true; }
    const all = cells(html), at = l => cellAfter(all, l), q = all.findIndex(x => x.startsWith('Haben Sie Fragen')), top = q < 0 ? [] : all.slice(0, q);
    put('street', top.map(x => x.match(new RegExp('^' + STREET + ', Berlin$'))?.[1]).find(Boolean)); put('deposit', after(c, 'Kaution')); put('energy_class', energyClass(at('Energieeffizienzklasse')));
    put('min_age', minAge(t));
    f.details = clean({ condition: at('Zustand'), certificate: certificate(at('Energieausweistyp')), energy_source: at('Wesentliche Energieträger'), heating_type: at('Heizungsart'), object_no: at('Objekt ID') });
    Object.assign(f, tagsOf(top.slice(top.findLastIndex(x => /Zimmer$/.test(x)) + 1)));
    put('title', heading(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1])); put('description', prose(between(html, /<h2[^>]*>\s*Objektbeschreibung\s*<\/h2>/, /<h2|<\/div>/)));
    f.photos = photos([...html.matchAll(/<img[^>]*?src="([^"]*\/real-estates\/[^"]*real-estate-detail\/([^"/]+?)(?:\.[\da-f]{8})?\.(?:jpe?g|png|webp))"/g)].map(m => [m[1], null]), 'https://www.grandcityproperty.de/');
    return f;
  },
};
export const wgf = {
  nextPages: () => [],
  hasList: html => /Freie Wohnungen/.test(html),
  list(html, base) {
    const out = [];
    for (const card of html.split('wohnungsangebot-teaser-item').slice(1)) {
      const link = card.match(/href="([^"]*\/wohnungsinserat\/([^"/]+)\/)"/), t = text('<a "' + card.split('wohnungsangebot-image')[0] + '>');
      if (!link) continue;
      const f = { ext_id: link[2], url: new URL(link[1], base).href, plz: t.match(/\b(1[0-4]\d{3})\s+Berlin/)?.[1] ?? null, features: [] };
      f.rooms = after(t, 'Zimmer:'); f.size = after(t, 'Größe:'); f.cold = after(t, 'Kaltmiete:');
      f.district = districtOf(t.match(/\d{5}\s+Berlin\s*,\s*([A-ZÄÖÜ][a-zäöüß]+(?: Berg)?)/)?.[1] ?? '');
      if (f.size && f.rooms) out.push(f);
    }
    return out;
  },
  detail(html, today) {
    const t = text(html), f = {}, put = (k, v) => { if (v != null) f[k] = v; };
    put('cold', after(t, 'Kaltmiete')); put('service', after(t, 'Betriebskosten')); put('heating', after(t, 'Heizkosten')); put('warm', after(t, 'Gesamtmiete')); put('shares', after(t, 'Geschäftsanteile'));
    put('free_from', isoDate(t, 'Verfügbar ab:', today)); put('floors', after(t, 'Anzahl Etagen'));
    const fl = t.match(/Etage\s+(\d+)\.\s*Obergeschoss|Etage\s+(Erdgeschoss)/); if (fl) f.floor = fl[1] ? +fl[1] : 0;
    put('year', +(t.match(/Baujahr\s*(1[89]\d\d|20\d\d)/)?.[1]) || null);
    const w = wbsOf(t); if (w.length) { f.wbs = w; f.wbs_needed = true; }
    f.features = [/Aufzug Ja/.test(t) && 'lift', /Balkon Ja/.test(t) && 'balcony', /Einbauküche Ja/.test(t) && 'kitchen', /Badezimmer Duschbad/.test(t) && 'shower', /Badezimmer Wannenbad/.test(t) && 'bath'].filter(Boolean);
    const c = cells(html), at = l => cellAfter(c, l);
    put('street', c.map(x => x.match(new RegExp('^' + STREET + ', 1[0-4]\\d{3} Berlin$'))?.[1]).find(Boolean)); put('deposit', after(t, 'Kaution')); put('min_age', minAge(t)); put('energy_class', energyClass(at('Energieeffizienzklasse')));
    const fee = de(t.match(new RegExp('einmalig\\s+' + N + '\\s*€\\s*Eintrittsgeld'))?.[1]);
    f.details = clean({ floor_cover: at('Bodenbelag'), entry_fee: fee, apply_email: mailIn(html.split('Ansprechpartner')[1]) });
    f.tags = [];
    f.photos = photos([...html.matchAll(/<img[^>]*class="attachment-post-thumbnail[^>]*?src="([^"]+)"/g)].map(m => [m[1], null]), 'https://wgf.berlin/');
    return f;
  },
};
/** Deutsche Wohnen names its flat pages in a sitemap that its robots.txt points to. Only that list and the open flat pages are read. */
export const deuwo = {
  nextPages: () => [],
  hasList: xml => /<urlset/.test(xml),
  list: xml => [...xml.matchAll(/<loc>\s*(https:\/\/www\.deutsche-wohnen\.com\/mieten\/mietangebote\/[^<\s]*?(\d+-\d+))\/?\s*<\/loc>/g)].map(m => ({ ext_id: m[2], url: decode(m[1]), features: [] })),
  /** null = not a flat for rent in Berlin. */
  detail(html, today) {
    const raw = html.match(/=\s*"([^"]*streetAndHouseNumber[^"]*)"/)?.[1] ?? html.match(/=\s*'([^']*streetAndHouseNumber[^']*)'/)?.[1];
    if (!raw) throw new Error('flat page looks different');
    const dig = o => { if (!o || typeof o !== 'object') return null; if ('streetAndHouseNumber' in o) return o; for (const v of Object.values(o)) { const r = dig(v); if (r) return r; } return null; };
    const d = dig(JSON.parse(decode(raw))), town = d.postCodeAndCity ?? '', f = {}, put = (k, v) => { if (v != null && v !== '') f[k] = v; };
    const row = l => d.sections?.flatMap(s => s.rows ?? []).find(r => r.label === l)?.value ?? null, plus = v => typeof v === 'number' && v > 0 ? v : null;
    if (!/^1[0-4]\d{3} Berlin/.test(town) || d.purchasePrice || !/Wohnung/.test(row('Typ') ?? 'Wohnung')) return null;
    const words = [d.heading, d.description, d.miscellaneous, ...(d.features ?? [])].join(' ');
    f.plz = town.slice(0, 5); put('locality', town.match(/ OT (.+)$/)?.[1].trim()); put('district', f.locality ? districtOf(f.locality) : null); put('street', d.streetAndHouseNumber?.trim());
    put('rooms', de(String(d.numberOfRooms ?? ''))); put('size', de(d.space?.match(/[\d.,]+/)?.[0]));
    put('cold', plus(d.rent)); put('warm', plus(d.warmRent)); put('service', plus(d.operatingCosts)); put('heating', plus(d.heatingCosts)); put('deposit', plus(d.securityDeposit));
    put('free_from', isoDate('ab ' + (row('Verfügbar ab') ?? ''), 'ab', today));
    const fl = row('Geschoss')?.match(/^(\d+)\.|^(Erdgeschoss|Erdgeschoß|Hochparterre)/i); if (fl) f.floor = fl[1] ? +fl[1] : 0;
    put('year', +d.constructionYear || null); put('energy', de(d.energyPassEnergyRequirements?.match(/[\d.,]+/)?.[0])); put('energy_class', energyClass(d.energyPassValueClass)); put('min_age', minAge(words));
    f.wbs = wbsOf(words); f.wbs_needed = f.wbs.length > 0 || /WBS[^.!?]{0,40}(?:erforderlich|nötig|notwendig)|(?:nur )?mit WBS/i.test(words);
    const nice = s => s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : null;
    f.details = clean({ kind: row('Art'), heating_type: nice(d.heatingType), energy_source: nice(d.energySource), certificate: certificate(d.energyPassType), object_no: row('Objekt-Id') });
    Object.assign(f, tagsOf(d.features ?? []));
    put('title', heading(d.heading)); put('description', prose(d.description ?? ''));
    return f;
  },
};
/** Labels and values of a table, as { label: value }. */
const table = html => Object.fromEntries([...html.matchAll(/<tr[^>]*>\s*<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => [text(m[1]).replace(/:$/, ''), text(m[2])]));
const euro = s => s == null ? null : de(s.match(new RegExp(N))?.[1]);
const floorOf = s => { const m = s?.match(/^(?:(\d+)|(EG|Erdgeschoss|Hochparterre))/i); return !m ? null : m[1] ? +m[1] : 0; };
const needsWbs = t => /WBS[^.!?]{0,40}(?:erford|nötig|notwendig)|(?:nur )?mit WBS|Wohnberechtigungsschein[^.!?]{0,40}(?<!nicht )(?:erforderlich|nötig|notwendig)/i.test(t);

export const adler = {
  nextPages: () => [],
  hasList: html => /adler_everreal/.test(html),
  list(html, base) {
    const out = [];
    for (const card of html.split(/<div class="[^"]*single-object-tile"/).slice(1)) {
      const id = card.match(/data-object-id="(\d+)"/)?.[1], link = card.match(/href="(\/expose\?[^"]+)"/)?.[1], t = text('<a ' + card), at = t.match(/(1[0-4]\d{3}) Berlin/);
      if (!id || !link || !at) continue;
      out.push({ ext_id: id, url: new URL(decode(link), base).href, plz: at[1], features: [], size: de(t.match(new RegExp(N + '\\s*qm'))?.[1]), rooms: de(t.match(new RegExp(N + '\\s*Zimmer (?!-)'))?.[1]) });
    }
    return out;
  },
  detail(html, today) {
    const f = {}, put = (k, v) => { if (v != null && v !== '') f[k] = v; }, v = table(html), text_ = between(html, /id="furnishing"[^>]*>/, /<[^<>]*id="heating_energy"/), energy = text(between(html, /id="heating_energy"[^>]*>/, /<[^<>]*id="traffic"/));
    const equip = between(text_, /<h3>\s*Ausstattung\s*<\/h3>/), costs = text(html);
    put('size', euro(v['Wohnfläche'])); put('rooms', euro(v['Anzahl Zimmer'])); put('warm', euro(v.Warmmiete));
    put('cold', after(costs, 'Kaltmiete')); put('service', after(costs, 'Nebenkosten')); put('heating', after(costs, 'Heizkosten')); put('deposit', after(costs, 'Kaution'));
    put('free_from', isoDate(costs, 'Verfügbar ab', today)); put('floor', floorOf(v.Etage)); put('year', +(energy.match(/Baujahr\D{0,12}(1[89]\d\d|20\d\d)/)?.[1]) || null);
    put('energy', de(energy.match(new RegExp(N + '\\s*kWh'))?.[1])); put('energy_class', energyClass(energy.match(/(?:effizienzklasse|Klasse)\s*:?\s*(A\+|[A-H])(?![a-z])/i)?.[1]));
    put('street', html.match(/location-address-text">\s*([^<]*\d[^<]*?)\s*<\/span>\s*<span class="location-address-text">\s*1[0-4]\d{3}/)?.[1]?.slice(0, 120));
    const words = text(text_) + ' ' + text(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? ''), w = wbsOf(words); f.wbs = w; f.wbs_needed = w.length > 0 || needsWbs(words); put('min_age', minAge(words));
    f.details = clean({ certificate: certificate(energy), energy_source: energy.match(/Energieträger\s*:?\s*([A-ZÄÖÜ][a-zäöüß]+)/)?.[1] });
    Object.assign(f, tagsOf(text(equip).split(/(?:^| )- /).filter(x => !/^\d+ Zimmer$/.test(x.trim()))));
    put('title', heading(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1])); put('description', prose(text_.replace(/^\s*<div[^>]*>\s*<h3>\s*Beschreibung\s*<\/h3>/, '')));
    f.photos = photos([...html.matchAll(/href="(https:\/\/resources\.everreal\.co\/[^"]+\/images\/[^"]+)"/g)].map(m => [m[1], null]));
    return f;
  },
};
/** The search page gets its list from this open address, which robots.txt expressly allows. It needs no key. */
export const covivio = {
  request: { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"objektart":"wohnung","paged":1}' },
  nextPages: () => [],
  hasList: t => /"success":true/.test(t),
  list(t) {
    const d = JSON.parse(t), all = typeof d.data === 'string' ? JSON.parse(d.data) : d.data, list = Object.values(all.objects ?? {});
    return list.filter(o => o.ort === 'Berlin' && o.objektart === 'wohnung' && o.url?.startsWith('https://www.covivio.immo/')).map(o => {
      const lat = +o.location?.lat, lng = +o.location?.lng, near = lat > 52.3 && lat < 52.7 && lng > 13 && lng < 13.8;
      return { ext_id: String(o.id), url: o.url, plz: /^1[0-4]\d{3}$/.test(o.plz) ? o.plz : null, cold: de(o.kaltmiete), warm: de(o.warmmiete), size: parseFloat(o.wohnflaeche) || null, rooms: parseFloat(String(o.anzahl_zimmer).replace(',', '.')) || null,
        street: [o.strasse, o.hausnummer].filter(Boolean).join(' ') || null, locality: o.regionaler_zusatz || null, district: districtOf(o.regionaler_zusatz ?? ''), lat: near ? lat : null, lng: near ? lng : null, features: featuresIn((o.merkmale ?? []).join(' | ')),
        photos: photos((o.images ?? []).map(i => [i.match(/src="([^"]+)"/)?.[1].replace(':443/', '/').replace(/-\d+x\d+(\.\w+)$/, '$1'), i.match(/alt="([^"]*)"/)?.[1]]).filter(p => p[0] && !/Service Sheet|Auszeichnung/i.test(p[1] ?? ''))) };
    });
  },
  detail(html, today) {
    const f = {}, put = (k, v) => { if (v != null && v !== '') f[k] = v; }, v = table(html), part = id => between(html, new RegExp(`<h2[^>]*id="expose-${id}"[^>]*>[^<]*</h2>`), /<h2/);
    put('cold', euro(v.Mietpreis)); put('service', euro(v.Betriebskosten)); put('heating', euro(v.Heizkosten)); put('warm', euro(v.Gesamtmiete)); put('deposit', euro(v.Kaution));
    put('free_from', isoDate('ab ' + (v['Frei ab'] ?? ''), 'ab', today)); put('floor', floorOf(v.Etage)); put('year', +v.Baujahr || null); put('energy', euro(Object.entries(v).find(([k]) => /kennwert/i.test(k))?.[1])); put('energy_class', energyClass(v['Energieeffizienzklasse']));
    const words = text(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? '') + ' ' + text(part('objektbeschreibung')) + ' ' + text(part('ausstattung')) + ' ' + (v.Wohnberechtigungsschein ?? '');
    f.wbs = wbsOf(words); f.wbs_needed = f.wbs.length > 0 || /^(?!nicht)/.test(v.Wohnberechtigungsschein ?? 'nicht') || needsWbs(words); put('min_age', minAge(words));
    f.details = clean({ certificate: certificate(v.Energieausweisart), heating_type: v.Heizungsart, energy_source: v['Wesentliche Energieträger'], object_no: v.Objektnummer });
    f.tags = /senior/i.test(words) ? ['Seniorenwohnen'] : []; f.features = featuresIn(text(part('ausstattung')).replace(/Tageslicht/, 'Tageslichtbad').replace(/Wannenbad/, 'Badewanne'));
    put('title', heading(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1])); put('description', prose([part('objektbeschreibung'), part('ausstattung')].join('<br><br>')));
    return f;
  },
};
/** Weekly offers of this cooperative, for members only. Everything is on one page. */
export const charlottenburger = {
  nextPages: () => [],
  hasList: html => /apartment-lists/.test(html),
  list(html, base, today) {
    const out = [];
    for (const raw of html.split('<div class="immobilie-list').slice(1)) {
      const card = raw.split('class="inquiry_block"')[0], t = text('<a "' + card), no = t.match(/WOHNUNGS-Nr\.\s*([\d/]+)/)?.[1], plz = t.match(/\|\s*(1[0-4]\d{3})\s+Berlin/)?.[1];
      const item = l => text(card.match(new RegExp(`<b>\\s*${l}\\s*</b>\\s*:?([\\s\\S]*?)</div>`))?.[1] ?? ''), num = s => euro(s || null);
      if (!no || !plz) continue;
      const place = card.match(/"(52\.\d+)"\s*,\s*"(13\.\d+)"/), equip = item('Ausstattung'), energy = item('Energiekennzahlen'), w = wbsOf(t), f = { ext_id: no, url: base, plz };
      f.street = [text(card.match(/class="strt">([^<]*)/)?.[1] ?? ''), text(card.match(/class="houseNo">([^<]*)/)?.[1] ?? '')].filter(Boolean).join(' ') || null;
      f.locality = text(card.match(/<h2>([^<]*)<\/h2>/)?.[1] ?? '') || null; f.district = f.locality ? districtOf(f.locality) : null;
      f.floor = floorOf(item('Etage')); f.rooms = num(item('Zimmer')); f.size = num(item('Wohnfläche')); f.warm = num(item('Gesamtmiete in Euro')); f.free_from = isoDate('ab ' + item('Voraus\\. frei ab'), 'ab', today);
      f.year = +(energy.match(/Bj\. ?(\d{4})/)?.[1]) || null; f.energy = de(energy.match(new RegExp('^[BV]:\\s*' + N))?.[1]); f.energy_class = energyClass(energy.match(/EEK:\s*([A-H]\+?)/)?.[1]);
      f.wbs = w; f.wbs_needed = w.length > 0 || needsWbs(t); f.members_only = /Nur für Mitglieder/i.test(t); f.lat = place ? +place[1] : null; f.lng = place ? +place[2] : null;
      f.details = clean({ heating_type: equip.match(/Heizungsart: ([^,]+)/)?.[1].replace(/^ZH$/, 'Zentralheizung').trim(), energy_source: equip.match(/Befeuerung: ([^,]+)/)?.[1].trim(), object_no: no });
      Object.assign(f, tagsOf(equip.split(',').map(s => s.replace(/^\s*Bad:\s*/, '')).filter(s => !/Heizungsart|Befeuerung/.test(s))));
      f.photos = photos([...card.matchAll(/class="rsImg" src="([^"]+)"/g)].map(m => [m[1], null]), base);
      out.push(f);
    }
    return out;
  },
};
export const amtsfeld = {
  nextPages: () => [],
  hasList: html => /objekt_list_box/.test(html),
  list(html, base) {
    const out = [];
    for (const card of html.split('class="row objektliste"').slice(1)) {
      const link = card.match(/href="([^"]*\?objekt=(\d+))"/), t = text('<a ' + card.split('detailbutton')[0] + '>'), at = t.match(/Ort (.+?), (1[0-4]\d{3}) Berlin/);
      if (!link || !at || !/Wohnung/.test(t)) continue;
      out.push({ ext_id: link[2], url: new URL(decode(link[1]), base).href, plz: at[2], street: at[1].slice(0, 120), rooms: after(t, 'Zimmer(?= \\d)'), size: after(t, 'Wohnfläche'), cold: after(t, 'Kaltmiete'), warm: after(t, 'Gesamtmiete'), features: [] });
    }
    return out;
  },
  detail(html, today) {
    const t = between(text(html), /Allgemeine Angaben/, /Irrtum vorbehalten/), f = {}, put = (k, v) => { if (v != null && v !== '') f[k] = v; };
    put('cold', after(t, 'Kaltmiete ca\\.:')); put('warm', after(t, 'Warmmiete ca\\.: (?:\\([^)]*\\) )?')); put('shares', after(t, 'Geschäftsanteile')); put('floor', floorOf(t.match(/Lage: (\d+|EG)/)?.[1]));
    put('energy', de(t.match(new RegExp(N + '\\s*kWh'))?.[1])); put('year', +(t.match(/Baujahr des Gebäudes: (\d{4})/)?.[1]) || null); put('free_from', isoDate(text(html), 'Frei ab:?', today));
    const w = wbsOf(t); f.wbs = w; f.wbs_needed = w.length > 0 || needsWbs(t);
    f.details = clean({ certificate: certificate(t.match(/Energie(?:bedarf|verbrauch)s?ausweis/i)?.[0]), energy_source: t.match(/Energieträger: ([A-ZÄÖÜ][a-zäöüß]+)/)?.[1], object_no: t.match(/WE-NR: ([\d /]+\d)/)?.[1], apply_email: mailIn(html.split('Ansprechpartner')[1]) });
    Object.assign(f, tagsOf([...(html.match(/class="ausstattung"[\s\S]*?<\/td>/)?.[0] ?? '').matchAll(/>(?:&nbsp;|\s)*([^<>]*[A-Za-z][^<>]*)</g)].map(m => decode(m[1]).trim())));
    f.photos = photos([...html.matchAll(/src="([^"]*\/immodb\/bilder\/objekte\/[^"]+)"/g)].map(m => [m[1], null]), 'https://www.wbg-amtsfeld.de/');
    return f;
  },
};
export const ADAPTERS = { gewobag, grandcity, wgf, deuwo, adler, covivio, charlottenburger, amtsfeld };

/** For landlords without a free flat: is the sentence that says so still on the page? */
export const stillNone = (html, sentence) => { const plain = s => s.replace(/[\u00ad\u200b]/g, '').replace(/\s+/g, ' ').toLowerCase(); return plain(text(html)).includes(plain(sentence)); };

/** True when robots.txt lets a general visitor read this path. The longest matching rule wins. */
export function robotsAllow(txt, path) {
  let on = false, last = '', best = ['', true];
  for (const line of txt.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { on = last === 'user-agent' ? on || v === '*' : v === '*'; }
    else if (on && v && (k === 'allow' || k === 'disallow')) {
      const re = new RegExp('^' + v.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\?\$$/, '$'));
      if (re.test(path) && (v.length > best[0].length || v.length === best[0].length && k === 'allow')) best = [v, k === 'allow'];
    }
    last = k;
  }
  return best[1];
}
