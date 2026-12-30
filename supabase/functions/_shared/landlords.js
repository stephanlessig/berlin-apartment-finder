// Reads the public listing pages of each landlord. Pure functions, so they can be tested without a network.
// Only basic facts and the link are kept: no photos, no titles, no descriptions.

export const text = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&euro;/g, '€').replace(/&sup2;/g, '²').replace(/&amp;/g, '&').replace(/&auml;/g, 'ä').replace(/&ouml;/g, 'ö').replace(/&uuml;/g, 'ü').replace(/&szlig;/g, 'ß').replace(/\s+/g, ' ').trim();
/** German number: 1.234,56 */
export const de = s => { if (s == null) return null; const n = parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isNaN(n) ? null : n; };
const N = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d{1,2}(?!\\d))?)';
const after = (t, label, unit = '') => de(t.match(new RegExp(label + '[^\\d]{0,12}' + N + '\\s*' + unit, 'i'))?.[1]);
const isoDate = (t, label, today) => {
  const m = t.match(new RegExp(label + '\\s*:?\\s*(?:(\\d{2})\\.(\\d{2})\\.(\\d{4})|(sofort))', 'i'));
  return !m ? null : m[4] ? today : `${m[3]}-${m[2]}-${m[1]}`;
};
const FEAT = { balcony: /balkon|loggia|terrasse/i, lift: /aufzug|fahrstuhl/i, kitchen: /einbauküche|\bEBK\b/i, step: /barrierefrei|stufenlos/i, bath: /badewanne/i, shower: /dusche/i, garden: /garten/i, cellar: /keller/i, parking: /stellplatz|tiefgarage/i, guest: /gäste-?wc/i };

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
  detail(html, today) {
    const t = text(html), f = {}, put = (k, v) => { if (v != null) f[k] = v; };
    put('cold', after(t, 'Grundmiete')); put('warm', after(t, 'Gesamtmiete'));
    put('service', after(t, 'Betriebskosten kalt')); put('heating', after(t, 'Betriebskosten warm'));
    const fl = t.match(/Etage\s*:?\s*(EG|Erdgeschoss|\d+)/i); if (fl) f.floor = /\d/.test(fl[1]) ? +fl[1] : 0;
    put('year', +(t.match(/Baujahr\s*:?\s*(1[89]\d\d|20\d\d)/)?.[1]) || null);
    put('energy', after(t, 'Energiekennwert', 'kWh'));
    const w = wbsOf(t.split(/Hinweis zu Ihrem Schutz/)[0]); if (w.length) { f.wbs = w; f.wbs_needed = true; }
    f.features = featuresIn(t.match(/Merkmale\s+besondere Eigenschaften(.*?)(?:Energieausweis|Weitere Informationen|Objektbeschreibung|$)/)?.[1] ?? '');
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
    f.features = featuresIn(t.split('Verfügbar ab:').pop());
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
    return f;
  },
};
export const ADAPTERS = { gewobag, grandcity, wgf };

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
