// Reads the public listing pages of each landlord. Pure functions, so they can be tested without a network.
// Only basic facts and the link are kept: no photos, no titles, no descriptions.

export const text = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&euro;/g, '€').replace(/&sup2;/g, '²').replace(/&amp;/g, '&').replace(/&auml;/g, 'ä').replace(/&ouml;/g, 'ö').replace(/&uuml;/g, 'ü').replace(/&szlig;/g, 'ß').replace(/\s+/g, ' ').trim();
/** German number: 1.234,56 */
export const de = s => { if (s == null) return null; const n = parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isNaN(n) ? null : n; };
const N = '(\\d{1,3}(?:\\.\\d{3})*(?:,\\d+)?|\\d+(?:,\\d+)?)';
const after = (t, label, unit = '') => de(t.match(new RegExp(label + '[^\\d]{0,12}' + N + '\\s*' + unit, 'i'))?.[1]);
const isoDate = (t, label, today) => {
  const m = t.match(new RegExp(label + '\\s*:?\\s*(?:(\\d{2})\\.(\\d{2})\\.(\\d{4})|(sofort))', 'i'));
  return !m ? null : m[4] ? today : `${m[3]}-${m[2]}-${m[1]}`;
};
const FEAT = { balcony: /balkon|loggia|terrasse/i, lift: /aufzug|fahrstuhl/i, kitchen: /einbauküche/i, step: /barrierefrei|stufenlos/i, bath: /badewanne/i, shower: /dusche/i, garden: /garten/i, cellar: /keller/i, parking: /stellplatz|tiefgarage/i, guest: /gäste-?wc/i };

const LOCALITY = { 0: 'Charlottenburg|Wilmersdorf|Schmargendorf|Grunewald|Westend|Halensee', 1: 'Friedrichshain|Kreuzberg', 2: 'Lichtenberg|Friedrichsfelde|Karlshorst|Hohenschönhausen|Fennpfuhl|Rummelsburg|Malchow|Wartenberg|Falkenberg', 3: 'Marzahn|Hellersdorf|Biesdorf|Kaulsdorf|Mahlsdorf', 4: 'Mitte|Wedding|Gesundbrunnen|Moabit|Tiergarten|Hansaviertel', 5: 'Neukölln|Britz|Buckow|Rudow|Gropiusstadt', 6: 'Pankow|Prenzlauer Berg|Weißensee|Buch|Karow|Niederschönhausen|Heinersdorf|Blankenburg|Rosenthal|Wilhelmsruh|Französisch Buchholz', 7: 'Reinickendorf|Tegel|Wittenau|Waidmannslust|Hermsdorf|Frohnau|Lübars|Märkisches Viertel|Borsigwalde|Heiligensee|Konradshöhe', 8: 'Spandau|Staaken|Siemensstadt|Haselhorst|Hakenfelde|Falkenhagener Feld|Wilhelmstadt|Gatow|Kladow', 9: 'Steglitz|Zehlendorf|Lichterfelde|Lankwitz|Dahlem|Nikolassee|Wannsee', 10: 'Tempelhof|Schöneberg|Mariendorf|Marienfelde|Lichtenrade|Friedenau', 11: 'Treptow|Köpenick|Altglienicke|Adlershof|Baumschulenweg|Bohnsdorf|Friedrichshagen|Grünau|Johannisthal|Müggelheim|Niederschöneweide|Oberschöneweide|Plänterwald|Rahnsdorf|Schmöckwitz' };
/** District number from a locality name such as "Marzahn Mitte". The longest name wins, "Mitte" only alone. */
export function districtOf(name) {
  let best = null, len = 0;
  for (const [d, names] of Object.entries(LOCALITY)) for (const n of names.split('|')) {
    if (n === 'Mitte' ? name.trim() === 'Mitte' : new RegExp(`(^|[^a-zäöüß])${n}`, 'i').test(name)) if (n.length > len) { best = +d; len = n.length; }
  }
  return best;
}

export const degewo = {
  listUrl: (base, page) => page === 1 ? base : null,
  /** Links to the other result pages, taken from the pager because they carry a checksum. */
  nextPages(html, base) {
    return [...new Set([...html.matchAll(/href="([^"]*tx_openimmo_immobilie[^"]*page[^"]*)"/g)].map(m => new URL(m[1].replace(/&amp;/g, '&'), base).href))]
      .filter(u => u.startsWith(new URL(base).origin) && /paginate/.test(decodeURIComponent(u)));
  },
  total: html => { const m = text(html).match(/(\d+)\s+Ergebnisse/); return m ? +m[1] : null; },
  list(html, base, today) {
    const out = new Map(), hits = [...html.matchAll(/href="([^"]*\/immosuche\/details\/([^"?#/]+)[^"]*)"/g)];
    const slugs = [...new Set(hits.map(h => h[2]))];
    slugs.forEach((slug, i) => {
      // One card runs from its first link to the first link of the next flat.
      const mine = hits.filter(h => h[2] === slug), next = slugs[i + 1] && hits.find(h => h[2] === slugs[i + 1]);
      const t = text('<a ' + html.slice(mine[0].index, next ? next.index : mine[0].index + 6000));
      const f = { ext_id: slug, url: new URL(mine[0][1], base).href.split(/[?#]/)[0] };
      f.size = de(t.match(new RegExp(N + '\\s*m²'))?.[1]);
      f.rooms = de(t.match(new RegExp(N + '\\s*Zimmer(?!-)'))?.[1]);
      f.warm = after(t, 'Warmmiete', '(?:€|Euro)') ?? de(t.match(new RegExp(N + '\\s*(?:€|Euro)'))?.[1]);
      f.free_from = isoDate(t, 'frei ab', today);
      f.wbs_needed = /mit WBS/i.test(t);
      const loc = t.match(/\d+\s?[a-z]?\s*\|\s*([A-ZÄÖÜ][\wäöüß -]{2,40}?)(?=\s{1,}(?:Mit WBS|Barriere|Aufzug|Dusche|Einbau|\d|Warm|frei)|$)/)?.[1];
      f.district = loc ? districtOf(loc) : null;
      f.features = Object.keys(FEAT).filter(k => FEAT[k].test(t));
      if (f.size && f.rooms) out.set(slug, f); // parking spaces and shops have no rooms
    });
    return [...out.values()];
  },
  detail(html, today) {
    const t = text(html), f = {}, put = (k, v) => { if (v != null) f[k] = v; };
    put('plz', t.match(/\b(1[0-4]\d{3})\s+Berlin/)?.[1]);
    put('cold', after(t, 'Nettokaltmiete')); put('service', after(t, 'Betriebskosten \\(kalt\\)(?!\\s*/)')); put('heating', after(t, 'Betriebskosten \\(warm\\)(?!\\s*/)'));
    put('warm', after(t, 'Warmmiete')); put('size', after(t, 'Wohnfläche', 'm²'));
    const fl = t.match(/Etage\s*:?\s*(EG|Erdgeschoss|\d+)(?:\s*von\s*(\d+))?/i);
    if (fl) { f.floor = /\d/.test(fl[1]) ? +fl[1] : 0; if (fl[2]) f.floors = +fl[2]; }
    put('year', +(t.match(/Baujahr\s*:?\s*(1[89]\d\d|20\d\d)/)?.[1]) || null);
    put('energy', after(t, 'Energie(?:verbrauch|bedarf|kennwert)[a-zäöü]*', 'kWh'));
    put('free_from', isoDate(t, 'frei ab', today));
    const w = [...new Set([...t.matchAll(/WBS[- ]?(100|140|160|180|220)/g)].map(m => m[1]))];
    if (w.length) { f.wbs = w; f.wbs_needed = true; }
    f.features = Object.keys(FEAT).filter(k => FEAT[k].test(t.match(/Ausstattung([\s\S]{0,1200})/)?.[1] ?? ''));
    return f;
  },
};
export const ADAPTERS = { degewo };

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
