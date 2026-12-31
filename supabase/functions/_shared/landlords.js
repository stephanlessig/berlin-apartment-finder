// Reads the public listing pages of each landlord. Pure functions, so they can be tested without a network.
// Facts and the link are kept: no photos, no titles, no descriptions, no names of contact persons.

const ENT = { nbsp: ' ', euro: '€', sup2: '²', amp: '&', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', quot: '"', lt: '<', gt: '>', ndash: '–' };
export const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m);
const bare = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
export const text = html => decode(bare(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** Every piece of text between two tags, so that a label is followed by its value. */
export const cells = html => bare(html).replace(/<!--[\s\S]*?-->/g, ' ').split(/<[^>]+>/).map(s => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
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
    const i = page.indexOf('details-price'), html = i < 0 ? page : (page.match(/<h1[\s\S]{0,600}/)?.[0] ?? '') + ' <p class="' + page.slice(i, i + 40000);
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
    f.details = clean({ floor_cover: at('Bodenbelag'), entry_fee: fee });
    f.tags = [];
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
    return f;
  },
};
export const ADAPTERS = { gewobag, grandcity, wgf, deuwo };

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
