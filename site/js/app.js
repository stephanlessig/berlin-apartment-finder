import { config } from './config.js';
import { PLACES } from './places.js';
import { CLASSES, DISTRICTS, FEATURES, blankFilter, distance, isMember, locate, matches, num as toNum, sorted, wbsFits } from './match.js';
import { house, sky, ic, ico } from './draw.js';
import { contact, inbox, TOPICS } from './contact.js';
import { legal, PAGES } from './legal.js';
import { LOGOS } from './logos.js';
import { letter, schufaFresh, TEMPLATE } from './letter.js';
import { groups } from './maps-groups.js';
import { resetMap, showMap } from './maps.js';
import { realStore } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clone = x => JSON.parse(JSON.stringify(x));

// ---------- state ----------
const KEY = 'baf-1', demo = ['localhost', '127.0.0.1'].includes(location.hostname) && (!config.supabaseKey || new URLSearchParams(location.search).has('demo')); // never on the public site
const ui = { lang: 'en', view: 'flats', map: true, maps: '', v: 3, F: { ...blankFilter(), wbs: 'no' } };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) Object.assign(ui, o, { v: 3 }, o.v >= 2 ? {} : { map: true }, { F: { ...blankFilter(), ...o.F, ...(o.v === 3 ? {} : { wbs: 'no' }) } }); } catch { /* storage may be blocked */ }
const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* same */ } };
const store = demo ? (await import('./demo.js')).demoStore() : realStore(config, () => { screen = 'newpass'; draw(); });
const D = store.data, mapKey = demo ? '' : config.googleMapsKey;
let screen = 'load', openGroups = [0, 1], selected = [], fitNext = true, note = '';

// ---------- words and numbers ----------
const L = (en, de) => ui.lang === 'de' ? de : en, P = a => L(a[0], a[1]);
const loc = () => ui.lang === 'de' ? 'de-DE' : 'en-GB';
const num = (n, d = 0) => n == null ? L('not stated', 'keine Angabe') : n.toLocaleString(loc(), { maximumFractionDigits: d });
const eur = (n, d = 0) => n == null ? L('Rent not stated', 'Miete nicht angegeben') : ui.lang === 'de' ? num(n, d) + ' €' : '€' + num(n, d);
// Labels already covered by a feature above.
const SAME = /^(?:balkon|terrasse|loggia|fahrstuhl|aufzug|lift|ebk|einbauküche|keller|mieterkeller|dusche|badewanne|badewanne eingemauert|garten|gäste-?wc|haustiere erlaubt|barrierearme wohnungsgestaltung|fußbodenheizung|tageslichtbad|bad mit fenster|balkon\/terr?asse)$/i;
const day = d => d ? new Date(typeof d === 'string' ? d + 'T12:00' : d).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }) : L('not stated', 'keine Angabe');
const hours = f => Math.max(0, Math.round((Date.now() - f.seen) / 36e5));
const ago = h => h < 24 ? L(`${h} h ago`, `vor ${h} Std.`) : L(`${Math.round(h / 24)} d ago`, `vor ${Math.round(h / 24)} T.`);
const roomsT = n => n == null ? L('Flat', 'Wohnung') : num(n, 1) + ' ' + (n === 1 ? L('room', 'Zimmer') : L('rooms', 'Zimmer'));
const floorT = f => f.floor == null ? L('Floor not stated', 'Etage unbekannt') : f.floor === 0 ? L('Ground floor', 'Erdgeschoss') : L('Floor ', 'Etage ') + f.floor + (f.floors ? L(' of ', ' von ') + f.floors : '');
const title = f => f.watch ? L('Possible new offers', 'Mögliche neue Angebote') : `${roomsT(f.rooms)} in ${DISTRICTS[f.d] ?? 'Berlin'}`;
const TYPES = { coop: ['Cooperative', 'Genossenschaft'], state: ['State-owned', 'Landeseigen'], priv: ['For-profit company', 'Privates Unternehmen'] };
const STATUS = [['Applied', 'Beworben'], ['Viewing', 'Besichtigung'], ['Offer', 'Zusage'], ['Rejected', 'Absage'], ['Withdrawn', 'Zurückgezogen'], ['Your confirmation needed', 'Deine Bestätigung nötig']];
const RANGE = [['warm', 'Warm rent', 'Warmmiete', '€'], ['cold', 'Cold rent', 'Kaltmiete', '€'], ['sqm', 'Cold rent per m²', 'Kaltmiete pro m²', '€'], ['size', 'Size', 'Größe', 'm²'], ['rooms', 'Rooms', 'Zimmer', ''], ['floor', 'Floor (0 = ground)', 'Etage (0 = Erdgeschoss)', ''], ['year', 'Year built', 'Baujahr', ''], ['energy', 'Energy use per year', 'Energieverbrauch pro Jahr', 'kWh/m²'], ['deposit', 'Deposit', 'Kaution', '€'], ['shares', 'Cooperative shares', 'Genossenschaftsanteile', '€']];
const DET = { kind: ['Type', 'Art'], condition: ['Condition', 'Zustand'], heating_type: ['Heating type', 'Heizungsart'], energy_source: ['Energy source', 'Energieträger'], certificate: ['Energy certificate', 'Energieausweis'], floor_cover: ['Flooring', 'Bodenbelag'], entry_fee: ['One-off joining fee', 'Einmaliges Eintrittsgeld'], object_no: ['Listing number', 'Objektnummer'] };
// German words the landlords use, for the English view. Anything not listed stays in German.
const WORDS = { neubau: 'New building', altbau: 'Old building', etagenwohnung: 'Flat in an apartment building', erdgeschosswohnung: 'Ground-floor flat', dachgeschoss: 'Top-floor flat', dachgeschosswohnung: 'Top-floor flat', maisonette: 'Maisonette', gepflegt: 'Well kept', neuwertig: 'Like new', modernisiert: 'Modernised', saniert: 'Renovated', renoviert: 'Renovated', erstbezug: 'First occupancy', 'fernwärme': 'District heating', gas: 'Gas', 'öl': 'Oil', strom: 'Electricity', 'strom, fernwärme': 'Electricity, district heating', zentral: 'Central', zentralheizung: 'Central heating', etagenheizung: 'Heating per flat', bedarf: 'Based on calculated demand', verbrauch: 'Based on past use', laminat: 'Laminate', parkett: 'Parquet', dielen: 'Floorboards', pvc: 'PVC', fliesen: 'Tiles', vinyl: 'Vinyl', venyl: 'Vinyl', 'fernheizung/zentralheizung': 'District or central heating', 'fern-/zentralwarmwasserversorgung': 'Central hot water', 'handtuchheizkörper': 'Towel radiator', breitbandkabelanschluss: 'Cable connection', 'warmwasserversorgung dezentral - durchlauferhitzer': 'Hot water from an electric heater in the flat', 'kein barrierearmer zugang bis zum mietobjekt (ab 4 stufen)': 'Four or more steps to the flat', gegensprechanlage: 'Intercom', isolierverglasung: 'Double glazing', 'spüle': 'Sink', 'e-herd': 'Electric cooker', tapeziert: 'Wallpapered', mehrfamilienhaus: 'Apartment building', seniorenwohnen: 'Senior housing', 'rückkanalfähiger breitbandkabelanschluss': 'Cable connection with internet', glasfaserleitung: 'Fibre connection', fliesenboden: 'Tiled floor', linoleum: 'Linoleum', schallschutzfenster: 'Soundproof windows', elektroherd: 'Electric cooker', 'elektroherd mit ceranfeld': 'Electric cooker with ceramic hob', gasherd: 'Gas cooker', 'barrierearme objektgestaltung': 'Low-barrier building', 'kunststoff-bodenbelag': 'Vinyl or plastic flooring', 'bodengleiche dusche': 'Walk-in shower', 'wärmetauscher': 'Heat exchanger', rollladen: 'Roller shutters', 'warmwasser zentral fernwärme dritte': 'Hot water from district heating', terrazzo: 'Terrazzo', 'einbauküche mit geräten': 'Fitted kitchen with appliances', steinboden: 'Stone floor' };
const W = s => ui.lang === 'de' ? ({ bedarf: 'Bedarfsausweis', verbrauch: 'Verbrauchsausweis' }[s] ?? s) : WORDS[s.toLowerCase()] ?? s;
const WBS = { no: ['No WBS needed', 'Ohne WBS'], mine: ['Fits my WBS', 'Passt zu meinem WBS'], only: ['Only flats needing a WBS', 'Nur mit WBS'] };
const AGE = { 24: ['Last 24 hours', 'Letzte 24 Stunden'], 72: ['Last 3 days', 'Letzte 3 Tage'], 168: ['Last 7 days', 'Letzte 7 Tage'] };

const flat = id => D.flats.find(f => f.id === +id), app = id => D.apps.find(a => a.id === +id);
const who = () => ({ wbs: D.me.wbs, memberOf: D.me.memberOf, applied: new Set(D.apps.map(a => a.id)) });
const find = (F, visible) => { const me = who(); return sorted(D.flats.filter(f => !f.gone && !(visible && D.hidden.includes(f.id)) && matches(f, F, me)), { ...blankFilter(), ...F }); };
const drawing = (f, h) => house(f, esc(L('Drawing of a house front. ', 'Zeichnung einer Hausfassade. ') + floorT(f)), h);

const pic = (f, h, i = 0) => f.photos[i] ? `<img src="${esc(f.photos[i].u)}" alt="${esc(f.photos[i].t || L(`Photo ${i + 1}`, `Foto ${i + 1}`))}" loading="lazy" referrerpolicy="no-referrer" data-pic="${f.id}">` : drawing(f, h);
/** Flats that need a WBS stay hidden until the person asks for them. Saved alerts keep their own setting. */
const startFilter = () => ({ ...blankFilter(), wbs: 'no' });
const wbsPick = () => `<label class="c wbsc"><input type="checkbox" data-w="1"${ui.F.wbs === 'no' ? '' : ' checked'}>${L('Also show flats that need a WBS', 'Auch Wohnungen zeigen, für die ein WBS nötig ist')}</label>`;
const tile = (icon, t, sub, acts = '') => `<div class="head page"><div class="ttl"><i class="tile"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${ico[icon]}"/></svg></i><div><h1>${t}</h1>${sub ? `<p class="hint">${sub}</p>` : ''}</div></div><div class="acts">${acts}</div></div>`;

/** Active filters as [text, key, value], for the removable buttons and for alert summaries. */
function parts(F) {
  F = { ...blankFilter(), ...F };
  const o = [], add = (t, k, v = '') => o.push([t, k, v]), n = s => ui.lang === 'de' ? String(s).replace('.', ',') : s;
  if (F.q) add(`“${F.q}”`, 'q');
  F.type.forEach(t => add(P(TYPES[t]), 'type', t));
  if (F.who) add(D.landlords.find(l => l.id === F.who)?.name ?? F.who, 'who');
  for (const [k, en, de, unit] of RANGE) { const [a, b] = F.r[k] ?? []; if (a || b) add(L(en, de).replace(/ \(.*/, '') + ' ' + (a && b ? `${n(a)}–${n(b)}` : a ? L('from ', 'ab ') + n(a) : L('up to ', 'bis ') + n(b)) + (unit ? ' ' + unit : ''), 'r', k); }
  F.d.forEach(d => add(DISTRICTS[d], 'd', d));
  if (F.plz) add(L('Postal code ', 'PLZ ') + F.plz, 'plz');
  if (locate(F.near) && F.km) add(L(`Within ${F.km} km of ${F.near}`, `Bis ${n(F.km)} km um ${F.near}`), 'km');
  if (F.from) add(L('Free from ', 'Frei ab ') + day(F.from), 'from');
  if (F.to) add(L('Free by ', 'Frei bis ') + day(F.to), 'to');
  F.feat.forEach(f => add(P(FEATURES[f]), 'feat', f));
  if (F.wbs) add(P(WBS[F.wbs]), 'wbs');
  if (F.ecl) add(L(`Energy class ${F.ecl} or better`, `Energieklasse ${F.ecl} oder besser`), 'ecl');
  if (F.noAge) add(L('No minimum age', 'Ohne Mindestalter'), 'noAge');
  if (F.age) add(P(AGE[F.age]), 'age');
  if (F.mem) add(L('Only my cooperatives', 'Nur meine Genossenschaften'), 'mem');
  if (F.hideA) add(L('Not yet applied', 'Noch nicht beworben'), 'hideA');
  if (!F.unk) add(L('Complete details only', 'Nur vollständige Angaben'), 'unk');
  return o;
}

// ---------- building blocks ----------
const opt = (v, t, s) => `<option value="${esc(v)}"${String(v) === String(s) ? ' selected' : ''}>${esc(t)}</option>`;
const field = (id, label, attrs = '') => `<label class="f">${label}<input id="${id}" ${attrs}></label>`;
const check = (k, v, t, on) => `<label class="c"><input type="checkbox" data-f="${k}" data-v="${v}"${on ? ' checked' : ''}>${esc(t)}</label>`;
const LOGO = '<img src="icon.svg" alt="" width="32" height="32">';

function filterPanel() {
  const F = ui.F;
  const range = k => { const [, en, de, unit] = RANGE.find(r => r[0] === k), [a, b] = F.r[k] ?? ['', ''], t = L(en, de); return `<div class="rng"><b>${t}${unit ? ' in ' + unit : ''}</b><input inputmode="decimal" data-r="${k}" data-i="0" value="${esc(a)}" placeholder="Min" aria-label="${t} min"><input inputmode="decimal" data-r="${k}" data-i="1" value="${esc(b)}" placeholder="Max" aria-label="${t} max"></div>`; };
  const part = (i, t, b) => `<details data-d="${i}"${openGroups.includes(i) ? ' open' : ''}><summary>${t}</summary><div class="in">${b}</div></details>`;
  return `<div class="fh"><h2>${L('Filters', 'Filter')}</h2><span><button class="txt" data-a="reset">${L('Clear all', 'Alle löschen')}</button> <button id="closef" data-a="closef">${L('Close', 'Schließen')}</button></span></div>
<label class="f" style="margin-bottom:16px">${L('Search', 'Suche')}<input type="search" data-s="q" value="${esc(F.q)}" placeholder="${L('Landlord, district, balcony', 'Vermieter, Bezirk, Balkon')}"></label>` +
  part(0, L('Rent and size', 'Miete und Größe'), ['warm', 'cold', 'sqm', 'size', 'rooms', 'deposit'].map(range).join('')) +
  part(1, L('Location', 'Lage'), `<div class="rng"><b>${L('Distance', 'Entfernung')}</b><input list="places" data-s="near" value="${esc(F.near)}" placeholder="${L('Postal code or place', 'PLZ oder Ort')}" aria-label="${L('Distance from', 'Entfernung von')}" aria-describedby="nh"><input inputmode="decimal" data-s="km" value="${esc(F.km)}" placeholder="${L('Max km', 'Max. km')}" aria-label="${L('Maximum km', 'Maximale km')}"></div><p class="hint" id="nh"></p>
<label class="f">${L('Postal codes', 'Postleitzahlen')}<input data-s="plz" value="${esc(F.plz)}" placeholder="10439, 13187, 12"></label><div>${DISTRICTS.map((d, i) => check('d', i, d, F.d.includes(i))).join('')}</div>`) +
  part(2, L('Landlord and access', 'Vermieter und Zugang'), `<div>${Object.keys(TYPES).map(t => check('type', t, P(TYPES[t]), F.type.includes(t))).join('')}</div>
<label class="f">${L('Landlord', 'Vermieter')}<select data-s="who">${opt('', L('All', 'Alle'), F.who)}${[...D.landlords].sort((a, b) => a.name.localeCompare(b.name)).map(l => opt(l.id, l.name, F.who)).join('')}</select></label>
<label class="f">WBS<select data-s="wbs">${opt('no', L('Hide flats that need one', 'Wohnungen mit WBS ausblenden'), F.wbs)}${opt('', L('Show all flats', 'Alle Wohnungen zeigen'), F.wbs)}${opt('mine', P(WBS.mine), F.wbs)}${opt('only', P(WBS.only), F.wbs)}</select></label>
${range('shares')}
${check('mem', '', L('Only cooperatives I belong to', 'Nur Genossenschaften, in denen ich Mitglied bin'), F.mem)}${check('noAge', '', L('Hide flats with a minimum age (senior housing)', 'Wohnungen mit Mindestalter ausblenden (Seniorenwohnen)'), F.noAge)}`) +
  part(3, L('Building and features', 'Gebäude und Ausstattung'), ['floor', 'year', 'energy'].map(range).join('') + `<label class="f">${L('Energy class', 'Energieklasse')}<select data-s="ecl">${opt('', L('Any', 'Alle'), F.ecl)}${CLASSES.slice(0, -1).map(c => opt(c, L(`${c} or better`, `${c} oder besser`), F.ecl)).join('')}</select></label><div>${Object.keys(FEATURES).map(f => check('feat', f, P(FEATURES[f]), F.feat.includes(f))).join('')}</div>`) +
  part(4, L('Move-in and listing', 'Einzug und Inserat'), `<label class="f">${L('Free from', 'Frei ab')}<input type="date" data-s="from" value="${esc(F.from)}"></label><label class="f">${L('Free no later than', 'Frei spätestens')}<input type="date" data-s="to" value="${esc(F.to)}"></label>
<label class="f">${L('First seen', 'Zuerst gesehen')}<select data-s="age">${opt('', L('Any time', 'Jederzeit'), F.age)}${Object.keys(AGE).map(k => opt(k, P(AGE[k]), F.age)).join('')}</select></label>
${check('hideA', '', L('Hide flats I applied for', 'Wohnungen mit Bewerbung ausblenden'), F.hideA)}${check('unk', '', L('Include flats with missing details', 'Auch Wohnungen mit fehlenden Angaben'), F.unk)}`) +
  `<div id="ffoot"><button class="pri" data-a="closef" id="showb"></button></div>`;
}
const wbsLine = f => { const fits = wbsFits(f, D.me.wbs); return f.wbsNeeded ? `<br><span class="${fits ? 'good' : 'warn'}">WBS ${esc(f.wbs.join(' / '))} ${L('needed', 'nötig')}</span>` : ''; };
const ageLine = f => f.minAge ? `<br><span class="warn">${L(`Only for people aged ${f.minAge} or over`, `Nur für Personen ab ${f.minAge} Jahren`)}</span>` : '';
const applyButton = (f, text = L('Prepare application', 'Bewerbung vorbereiten')) => app(f.id) ? `<span class="done">${P(STATUS[app(f.id).st])}</span>` : f.gone ? `<span class="hint">${L('No longer listed', 'Nicht mehr inseriert')}</span>` : `<button class="pri" data-a="apply" data-id="${f.id}">${text}</button>`;
const letterMark = f => `<i class="t-${f.type}" aria-hidden="true">${esc(f.who.replace(/[„“]/g, '')[0].toUpperCase())}</i>`;
const badLogos = new Set();
const mark = f => LOGOS[f.landlord] && !badLogos.has(f.landlord) ? `<img class="logo" src="${LOGOS[f.landlord]}" alt="" title="Logo © ${esc(f.who)}" data-logo="${esc(f.landlord)}" referrerpolicy="no-referrer">` : letterMark(f);
function card(f) {
  const x = distance(f, locate(ui.F.near)), saved = D.saved.includes(f.id), h = hours(f);
  if (f.watch) return `<article class="card"><div class="body"><h3>${esc(title(f))}</h3><div class="own">${mark(f)}<div>${esc(f.who)}</div></div><p class="hint">${L('This landlord’s page no longer says that nothing is free. Please look at the page itself, as details cannot be read automatically.', 'Auf der Seite dieses Vermieters steht nicht mehr, dass nichts frei ist. Bitte sieh dort selbst nach, denn Einzelheiten lassen sich nicht automatisch lesen.')}</p><div class="row"><a class="btn pri" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${L('Open the offers', 'Angebote öffnen')}</a><button data-a="hide" data-id="${f.id}">${L('Hide', 'Ausblenden')}</button></div></div></article>`;
  return `<article class="card"><div class="shot"><button class="pic" data-a="open" data-id="${f.id}" aria-label="Details: ${esc(title(f))}">${pic(f)}</button>${h < 24 && !f.gone ? `<span class="tag">${L('New, ', 'Neu, ')}${ago(h)}</span>` : ''}${f.wbsNeeded ? '<span class="tag w">WBS</span>' : ''}${f.photos.length > 1 ? `<span class="cnt">${L(`${f.photos.length} photos`, `${f.photos.length} Fotos`)}</span>` : ''}<button class="save" data-a="save" data-id="${f.id}" aria-pressed="${saved}" aria-label="${L('Save flat', 'Wohnung merken')}">${ic('heart')}</button></div>
<div class="body"><div class="price"><span class="big">${eur(f.warm ?? f.cold)}</span><span class="who">${f.warm == null ? f.cold == null ? '' : L('cold', 'kalt') : 'warm' + (f.cold == null ? '' : ` · ${eur(f.cold)} ${L('cold', 'kalt')}`)}</span></div>
<h3>${esc(title(f))}</h3><div class="fx"><span>${ic('size')}${num(f.size, 1)} m²</span><span>${ic('floor')}${floorT(f)}</span>${f.plz ? `<span>${ic('pin')}${esc(f.plz)}${x == null ? '' : `, ${num(x, 1)} km`}</span>` : ''}</div>
<div class="own">${mark(f)}<div>${esc(f.who)}${wbsLine(f)}${ageLine(f)}${f.type === 'coop' ? `<br><span class="${isMember(f, D.me) ? 'good' : 'hint'}">${isMember(f, D.me) ? L('You are a member', 'Du bist Mitglied') : f.membersOnly ? L('For members only', 'Nur für Mitglieder') : L('Membership needed', 'Mitgliedschaft nötig')}</span>` : ''}</div></div>
<div class="three"><button data-a="open" data-id="${f.id}" aria-label="Details: ${esc(title(f))}">Details</button><a class="btn" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer" aria-label="${L('Original listing', 'Originalinserat')}: ${esc(title(f))}">Original${ic('out')}</a>${applyButton(f, L('Apply', 'Bewerben'))}</div></div></article>`;
}

// ---------- flats ----------
let shown = 0;
function results(keep) {
  const F = ui.F, list = find(F, true), active = parts(F).filter(x => x[1] !== 'wbs' || F.wbs !== 'no'), here = locate(F.near), wbsMore = !list.length && F.wbs === 'no' ? find({ ...F, wbs: '' }, true).length : 0;
  if (!keep) shown = 60;
  $('nh').textContent = F.near && !here ? L('Not found. Use a Berlin postal code or a place from the list.', 'Nicht gefunden. Bitte Berliner PLZ oder einen Ort aus der Liste eingeben.') : L('Straight-line distance. Flats without an exact address count from the middle of their postal code.', 'Luftlinie. Wohnungen ohne genaue Adresse zählen ab der Mitte ihres Postleitzahlgebiets.');
  $('showb').textContent = L(`Show ${list.length} flats`, `${list.length} Wohnungen zeigen`);
  $('res').innerHTML = `<div class="head"><h2 class="ct">${list.length} ${list.length === 1 ? L('flat fits', 'Wohnung passt') : L('flats fit', 'Wohnungen passen')}</h2><div class="acts"><div class="seg" role="group" aria-label="${L('View', 'Ansicht')}"><button data-a="mode" data-v="" aria-pressed="${!ui.map}">${ic('list')}${L('List', 'Liste')}</button><button data-a="mode" data-v="1" aria-pressed="${ui.map}">${ic('map')}${L('Map', 'Karte')}</button></div><button id="openf" data-a="openf">${L('Filters', 'Filter')}<span class="n">${active.length}</span></button><button data-a="mkalert">${L('Email me new matches', 'Neue Treffer per E-Mail')}</button><select id="sort" data-s="sort" aria-label="${L('Sort by', 'Sortieren nach')}">${[['new', 'Newest first', 'Neueste zuerst'], ['warm', 'Lowest warm rent', 'Niedrigste Warmmiete'], ['sqm', 'Lowest rent per m²', 'Niedrigste Miete pro m²'], ['size', 'Largest first', 'Größte zuerst'], ['km', 'Nearest first', 'Nächste zuerst']].map(o => opt(o[0], L(o[1], o[2]), F.sort)).join('')}</select></div></div>
<div class="chips">${active.map(([t, k, v]) => `<button data-a="chip" data-k="${k}" data-v="${esc(v)}" aria-label="${esc(L('Remove filter: ', 'Filter entfernen: ') + t)}">${esc(t)}</button>`).join('')}</div>` +
  (!list.length ? D.flats.length ? `<div class="none"><h2>${L('No flat fits all of these filters', 'Keine Wohnung erfüllt alle Filter')}</h2><p>${L('Remove a filter above, or save this search and get an email when one appears.', 'Entferne oben einen Filter oder speichere die Suche und erhalte eine E-Mail bei neuen Treffern.')}</p><div class="acts" style="justify-content:center">${wbsMore ? `<button class="pri" data-a="wbsOn">${wbsMore === 1 ? L('Show 1 flat that needs a WBS', '1 Wohnung mit WBS zeigen') : L(`Show ${wbsMore} flats that need a WBS`, `${wbsMore} Wohnungen mit WBS zeigen`)}</button>` : ''}<button data-a="reset">${L('Clear all filters', 'Alle Filter löschen')}</button></div></div>` : `<div class="none"><h2>${L('No flats collected yet', 'Noch keine Wohnungen gesammelt')}</h2><p>${L('Flats appear here once the first landlord is connected.', 'Wohnungen erscheinen hier, sobald der erste Vermieter verbunden ist.')}</p></div>`
    : ui.map ? `<div style="position:relative"><div id="map" role="group" aria-label="${L('Map of matching flats', 'Karte der passenden Wohnungen')}"></div><div id="mcard"></div></div><div id="legend"><span><i class="k"></i>${L('No WBS needed', 'Ohne WBS')}</span><span><i class="k w"></i>${L('WBS needed', 'WBS nötig')}<button class="info" data-a="wbsInfo" aria-label="${L('What is a WBS?', 'Was ist ein WBS?')}">i</button></span><span><i class="k d"></i>${L('One dot per room', 'Ein Punkt pro Zimmer')}</span><span><i class="k a"></i>${L('Only the postal code is known', 'Nur Postleitzahl bekannt')}</span></div><p class="hint" id="mn"></p>`
      : `<div class="grid">${list.slice(0, shown).map(card).join('')}</div>${list.length > shown ? `<p style="margin-top:28px;text-align:center"><button data-a="more">${L('Show more flats', 'Mehr Wohnungen zeigen')}</button></p>` : ''}`) +
  (D.hidden.length ? `<p style="margin-top:24px"><button class="txt" data-a="unhide">${L(`Show ${D.hidden.length} hidden again`, `${D.hidden.length} ausgeblendete wieder zeigen`)}</button></p>` : '');
  if (ui.map && list.length) drawMap(list, here);
}
function drawMap(list, here) {
  const place = $('map');
  if (mapKey && !ui.maps) {
    place.innerHTML = `<div class="ask"><h3>${L('Which map would you like?', 'Welche Karte möchtest du?')}</h3><p>${L('The map provider receives your IP address and the area you look at. You can change this under Account.', 'Der Kartendienst erhält deine IP-Adresse und den angezeigten Ausschnitt. Du kannst das unter „Konto“ ändern.')} <a href="#privacy">${P(PAGES.privacy)}</a></p><div class="acts"><button data-a="maps" data-v="google">Google Maps</button><button data-a="maps" data-v="osm">OpenStreetMap</button></div></div>`;
    return;
  }
  const max = toNum(ui.F.km), gs = groups(list), off = list.length - gs.reduce((a, g) => a + g.flats.length, 0), fit = fitNext;
  fitNext = false; selected = selected.filter(k => gs.some(g => g.key === k));
  const chosen = gs.filter(g => selected.includes(g.key)).flatMap(g => g.flats);
  const view = {
    flats: list, circle: here && max ? { at: here, km: max } : null, picked: selected,
    label: fs => fs.length > 1 ? String(fs.length) : (fs[0].warm ?? fs[0].cold) == null ? L('Rent?', 'Miete?') : eur(fs[0].warm ?? fs[0].cold),
    describe: (c, wbs) => { const f = c.flats[0], n = c.flats.length; return (n > 1 ? L(`${n} flats`, `${n} Wohnungen`) : `${title(f)}, ${eur(f.warm ?? f.cold)}`) + (wbs ? n === 1 ? L(', WBS needed', ', WBS nötig') : L(`, ${wbs} need a WBS`, `, ${wbs} mit WBS`) : ''); },
    pick: keys => { selected = keys.every(k => selected.includes(k)) ? [] : keys; drawMap(list, here); if (selected.length && innerWidth < 861) $('mcard').scrollIntoView({ block: 'nearest' }); },
  };
  $('mcard').innerHTML = chosen.length ? `<button id="mclose" data-a="unpick">${L('Close', 'Schließen')}</button>${chosen.map(card).join('')}` : '';
  showMap(place, view, { key: ui.maps === 'google' ? mapKey : '', claim: () => store.claimMap(), lang: ui.lang }, fit).then(() => {
    if (place.isConnected) $('mn').textContent = off ? L(`${off} without a postal code: only in the list.`, `${off} ohne Postleitzahl: nur in der Liste.`) : '';
  }).catch(() => { place.innerHTML = `<p class="busy">${L('The map could not load. The list still works.', 'Die Karte konnte nicht geladen werden. Die Liste funktioniert weiter.')}</p>`; });
}

// ---------- other pages ----------
const schufaNote = d => !d ? `<span class="hint">${L('Landlords usually ask for a report that is 3 months old or newer.', 'Vermieter verlangen meist eine Auskunft, die höchstens 3 Monate alt ist.')}</span>` : schufaFresh(d) ? `<span class="good">${L('3 months old or newer. Your messages will mention it.', 'Höchstens 3 Monate alt. Deine Nachrichten erwähnen sie.')}</span>` : `<span class="warn">${L('Older than 3 months. Your messages will not mention it.', 'Älter als 3 Monate. Deine Nachrichten erwähnen sie nicht.')}</span>`;
const V = {
  flats: () => `<div class="two"><aside id="filters" aria-label="${L('Filters', 'Filter')}">${filterPanel()}</aside><section id="res"></section></div>`,
  alerts: () => `${tile('alerts', L('Email alerts', 'E-Mail-Benachrichtigungen'), `${L('Sent to', 'Gesendet an')} ${esc(D.me.email)}. ${L('You never get the same flat twice.', 'Eine Wohnung wird dir nie zweimal geschickt.')}`, `<button class="pri" data-a="go" data-v="flats">${L('New alert from filters', 'Neue Suche aus Filtern')}</button>`)}
<div class="list">${D.alerts.map(a => `<div class="item nopic"><div><h3>${esc(a.name)}</h3><p>${esc(parts(a.filter).map(x => x[0]).join(' · ') || L('All flats', 'Alle Wohnungen'))}</p><p class="hint">${L(`${find(a.filter).length} current matches`, `${find(a.filter).length} aktuelle Treffer`)}</p></div>
<div class="acts"><label class="c"><input type="checkbox" data-al="on" data-id="${a.id}"${a.on ? ' checked' : ''}>${L('On', 'An')}</label><select data-al="freq" data-id="${a.id}" style="width:auto" aria-label="${L('How often', 'Wie oft')}">${opt('now', L('Right away', 'Sofort'), a.freq)}${opt('day', L('Once a day', 'Einmal täglich'), a.freq)}</select><button data-a="editA" data-id="${a.id}">${L('Open', 'Öffnen')}</button><button data-a="delA" data-id="${a.id}">${L('Delete', 'Löschen')}</button></div></div>`).join('') || `<div class="item nopic"><p>${L('No alerts yet. Set filters under Flats, then choose “Email me new matches”.', 'Noch keine Benachrichtigungen. Filter unter „Wohnungen“ setzen, dann „Neue Treffer per E-Mail“ wählen.')}</p></div>`}</div>`,
  apps() {
    const saved = D.saved.filter(i => !app(i)).map(flat).filter(Boolean);
    return `${tile('apps', L('Applications', 'Bewerbungen'), L(`${D.apps.length} so far`, `Bisher ${D.apps.length}`))}<div class="list">${D.apps.map(a => { const f = flat(a.id); return !f ? '' : `<div class="item"><div class="thumb">${pic(f, 150)}</div><div><h3>${esc(title(f))}, ${eur(f.warm ?? f.cold)}</h3><p>${esc(f.who)}${f.plz ? `, ${esc(f.plz)} Berlin` : ''}</p><p class="hint">${L('Applied on', 'Beworben am')} ${day(a.at)}</p>${a.st === 3 || a.st === 4 ? `<p class="warn">${P(STATUS[a.st])}</p>` : `<div class="steps" aria-hidden="true">${[0, 1, 2].map(i => { const now = a.st === 5 ? 0 : a.st; return `<i class="${i < now ? 'past' : i === now ? 'on' : ''}">${P(STATUS[i])}</i>`; }).join('')}</div>`}</div>
<div class="acts"><select data-ap="st" data-id="${a.id}" style="width:auto" aria-label="Status">${STATUS.map((s, i) => opt(i, P(s), a.st)).join('')}</select><button data-a="open" data-id="${a.id}">${L('Flat', 'Wohnung')}</button></div>
<label class="f" style="grid-column:1/-1">${L('Notes', 'Notizen')}<input data-ap="note" data-id="${a.id}" value="${esc(a.note)}" maxlength="2000" placeholder="${L('Viewing date, contact person', 'Besichtigungstermin, Ansprechperson')}"></label></div>`; }).join('') || `<div class="item nopic"><p>${L('You have not applied for any flat yet.', 'Du hast dich noch auf keine Wohnung beworben.')}</p></div>`}</div>
${saved.length ? `<h2 style="margin:40px 0 20px">${L('Saved for later', 'Gemerkt')}</h2><div class="grid">${saved.map(card).join('')}</div>` : ''}`;
  },
  account() {
    const p = D.me, coops = D.landlords.filter(l => l.type === 'coop'), sec = (t, h, b) => `<div class="sec"><div><h2>${t}</h2><p class="hint">${h}</p></div><div>${b}</div></div>`;
    return `${tile('settings', L('Your account', 'Dein Konto'), esc(p.email), `<button data-a="out">${L('Sign out', 'Abmelden')}</button>`)}${D.messages ? sec(L('Messages', 'Nachrichten'), L('From the contact page. Only you can read them.', 'Von der Kontaktseite. Nur du kannst sie lesen.'), inbox(D.messages, L, esc, t => new Date(t).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }))) : ''}<form id="pf">
${sec(L('Application details', 'Bewerbungsdaten'), L('Used to fill in applications. Other people on this site cannot see them.', 'Zum Ausfüllen von Bewerbungen. Andere Personen auf dieser Seite sehen sie nicht.'), `<div class="fg">${field('p-name', 'Name', `value="${esc(p.name)}" maxlength="120" autocomplete="name"`)}${field('p-phone', L('Phone', 'Telefon'), `type="tel" value="${esc(p.phone)}" maxlength="40" autocomplete="tel"`)}${field('p-people', L('People moving in', 'Personen im Haushalt'), `type="number" min="1" max="20" value="${p.people ?? ''}"`)}${field('p-income', L('Monthly net household income in €', 'Haushaltsnetto pro Monat in €'), `type="number" min="0" max="100000" value="${p.income ?? ''}"`)}
<label class="f">WBS<select id="p-wbs">${opt('', L('I have none', 'Ich habe keinen'), p.wbs)}${['100', '140', '160', '180', '220'].map(w => opt(w, 'WBS ' + w, p.wbs)).join('')}</select></label>${field('p-schufa', L('Date of your SCHUFA report', 'Datum deiner SCHUFA-Auskunft'), `type="date" min="2000-01-01" max="${new Date().toISOString().slice(0, 10)}" value="${esc(p.schufaDate ?? '')}" aria-describedby="sf"`)}</div><p id="sf" style="margin-top:8px">${schufaNote(p.schufaDate)}</p>`)}
${sec(L('Message to landlords', 'Nachricht an Vermieter'), L('Always in German. The words in curly brackets are filled in for each flat.', 'Immer auf Deutsch. Wörter in geschweiften Klammern werden je Wohnung ersetzt.'), `<textarea id="p-msg" rows="10" maxlength="4000" lang="de" aria-label="${L('Message', 'Nachricht')}">${esc(p.message || TEMPLATE)}</textarea>`)}
${coops.length ? sec(L('My cooperatives', 'Meine Genossenschaften'), L('For all others, the message says that you would like to join.', 'Bei allen anderen steht in der Nachricht, dass du beitreten möchtest.'), `<div class="fg" style="gap:0 14px">${coops.map(c => `<label class="c"><input type="checkbox" name="coop" value="${esc(c.id)}"${p.memberOf.includes(c.id) ? ' checked' : ''}>${esc(c.name)}</label>`).join('')}</div>`) : ''}
<p style="padding-bottom:26px"><button class="pri">${L('Save changes', 'Änderungen speichern')}</button></p></form>
${sec(L('SCHUFA file', 'SCHUFA-Datei'), L('Private: only your account can open it here. It is never sent automatically. PDF, JPG or PNG up to 10 MB.', 'Privat: Nur dein Konto kann sie hier öffnen. Sie wird nie automatisch gesendet. PDF, JPG oder PNG bis 10 MB.'), `<div class="acts">${p.schufaFile ? `<span class="done">${L('Uploaded on', 'Hochgeladen am')} ${day(p.schufaFile.at)}</span><button data-a="getSchufa">${L('Download', 'Herunterladen')}</button><button data-a="delSchufa">${L('Delete', 'Löschen')}</button>` : ''}<label class="btn${p.schufaFile ? '' : ' pri'}">${p.schufaFile ? L('Replace', 'Ersetzen') : L('Upload file', 'Datei hochladen')}<input type="file" id="schufa" accept="application/pdf,image/jpeg,image/png"></label></div>`)}
${mapKey ? sec(L('Map', 'Karte'), L('Used on this device. Google Maps switches to OpenStreetMap when the free amount for the day is used up.', 'Gilt auf diesem Gerät. Google Maps wechselt zu OpenStreetMap, wenn das kostenlose Tageskontingent aufgebraucht ist.'), `<div class="seg" role="group" aria-label="${L('Map', 'Karte')}">${[['google', 'Google Maps'], ['osm', 'OpenStreetMap']].map(([v, t]) => `<button data-a="maps" data-v="${v}" aria-pressed="${ui.maps === v}">${t}</button>`).join('')}</div>`) : ''}
${demo ? '' : `<form id="cf">${sec(L('Password', 'Passwort'), L('At least 10 characters.', 'Mindestens 10 Zeichen.'), `<div class="fg">${field('c-pw', L('New password', 'Neues Passwort'), 'type="password" minlength="10" required autocomplete="new-password"')}<div style="align-self:end"><button>${L('Change password', 'Passwort ändern')}</button></div></div>`)}</form>`}
${D.people ? `<form id="iv">${sec(L('People', 'Personen'), L('Only people on this list can create an account. Removing someone ends their access.', 'Nur Personen auf dieser Liste können ein Konto anlegen. Wer entfernt wird, verliert den Zugang.'), `<div>${D.people.map(x => `<div class="acts" style="justify-content:space-between"><span>${esc(x.email)}</span>${x.is_owner ? `<span class="hint">${L('Owner', 'Verwaltung')}</span>` : `<button type="button" data-a="uninvite" data-v="${esc(x.email)}">${L('Remove', 'Entfernen')}</button>`}</div>`).join('')}</div><div class="fg" style="margin-top:14px">${field('i-mail', L('Email of a friend', 'E-Mail einer Freundin oder eines Freundes'), 'type="email" required')}<div style="align-self:end"><button>${L('Add', 'Hinzufügen')}</button></div></div>`)}</form>
${sec(L('Last checks for flats', 'Letzte Abfragen'), '', D.checks.map(c => `<p>${esc(c.landlord_id)}, ${new Date(c.at).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' })}: ${c.error ? `<span class="warn">${esc(c.error)}</span>` : L(`${c.found} listed, ${c.added} new`, `${c.found} inseriert, ${c.added} neu`)}</p>`).join('') || `<p>${L('None yet.', 'Noch keine.')}</p>`)}` : ''}`;
  },
};

// ---------- dialogs ----------
const wbsInfo = () => `<div class="dlg"><h2 id="dt">${L('What is a WBS?', 'Was ist ein WBS?')}</h2>
<p>${L('A WBS (Wohnberechtigungsschein) is a housing permit. You need one to rent a subsidised flat in Berlin.', 'Ein WBS (Wohnberechtigungsschein) berechtigt dich, eine geförderte Wohnung in Berlin zu mieten.')}</p>
<ul><li><b>${L('Who can get one:', 'Wer ihn bekommt:')}</b> ${L('usually adults whose household income is below a limit. The limit depends on the size of the household. There are also rules on residence.', 'in der Regel Erwachsene, deren Haushaltseinkommen unter einer Grenze liegt. Die Grenze hängt von der Haushaltsgröße ab. Dazu kommen Regeln zum Aufenthalt.')}</li>
<li><b>${L('The number:', 'Die Zahl:')}</b> ${L('WBS 100, 140, 160, 180 or 220 stands for the income level. A flat asks for certain levels.', 'WBS 100, 140, 160, 180 oder 220 steht für die Einkommensstufe. Für jede Wohnung gelten bestimmte Stufen.')}</li>
<li><b>${L('Flat size:', 'Wohnungsgröße:')}</b> ${L('as a rule, one room per person, with exceptions.', 'grundsätzlich ein Raum pro Person, mit Ausnahmen.')}</li>
<li><b>${L('How to apply:', 'So beantragst du ihn:')}</b> ${L('online or on paper at a citizens’ or housing office (Bürgeramt or Wohnungsamt). It is free and usually valid for one year.', 'online oder auf Papier beim Bürger- oder Wohnungsamt. Er kostet nichts und gilt in der Regel ein Jahr.')}</li></ul>
<p>${L('A WBS does not guarantee you a flat. If you have one, enter it under Account.', 'Ein WBS garantiert keine Wohnung. Wenn du einen hast, trag ihn unter „Konto“ ein.')}</p>
<div class="acts"><a class="btn pri" href="https://service.berlin.de/dienstleistung/120671/" target="_blank" rel="noopener noreferrer">${L('Official page and application (German)', 'Offizielle Seite und Antrag')}</a><button data-a="close">${L('Close', 'Schließen')}</button></div></div>`;
function fits(f) {
  const o = [], w = wbsFits(f, D.me.wbs);
  if (f.wbsNeeded) o.push([w, w ? L('Your WBS fits', 'Dein WBS passt') : w === null ? L('Needs a WBS. The level is not stated.', 'WBS nötig. Die Stufe ist nicht angegeben.') : L(`Needs WBS ${f.wbs.join(' or ')}, which is not in your account`, `WBS ${f.wbs.join(' oder ')} nötig, in deinem Konto nicht hinterlegt`)]);
  if (f.minAge) o.push([false, L(`Only for people aged ${f.minAge} or over`, `Nur für Personen ab ${f.minAge} Jahren`)]);
  if (f.type === 'coop') o.push([true, isMember(f, D.me) ? L('You are a member of this cooperative', 'Du bist Mitglied dieser Genossenschaft') : L('Membership needed. The message says that you would like to join.', 'Mitgliedschaft nötig. Die Nachricht nennt deinen Beitrittswunsch.')]);
  if (f.membersOnly && !isMember(f, D.me)) o.push([false, L('Offered to members only', 'Nur für Mitglieder angeboten')]);
  if (f.warm && D.me.income) { const s = Math.round(f.warm / D.me.income * 100); o.push([s <= 33, L(`Warm rent is ${s}% of your net income`, `Warmmiete entspricht ${s} % deines Nettoeinkommens`)]); }
  return o;
}
function detail(f) {
  const costs = [['#0176d3', L('Cold rent', 'Kaltmiete'), f.cold], ['#e0962a', L('Service charges', 'Betriebskosten'), f.nk], ['#7b3fc4', L('Heating', 'Heizkosten'), f.heat]].filter(c => c[2]), sum = costs.reduce((a, c) => a + c[2], 0);
  const facts = [[L('Size', 'Größe'), num(f.size, 2) + (f.size ? ' m²' : '')], [L('Rooms', 'Zimmer'), num(f.rooms, 1)], [L('Cold rent per m²', 'Kaltmiete pro m²'), f.sqm == null ? num(null) : eur(f.sqm, 2)], [L('Floor', 'Etage'), floorT(f)], [L('Free from', 'Frei ab'), day(f.free)], [L('Year built', 'Baujahr'), f.year ?? num(null)], [L('Energy use', 'Energieverbrauch'), f.energy == null ? num(null) : num(f.energy) + ' kWh/m²'], [L('Energy class', 'Energieklasse'), f.ecl ?? num(null)], [L('Deposit', 'Kaution'), f.deposit == null ? num(null) : eur(f.deposit)], ...(f.shares == null ? [] : [[L('Cooperative shares', 'Genossenschaftsanteile'), eur(f.shares)]]), ...Object.keys(DET).filter(k => f.det[k]).map(k => [P(DET[k]), k === 'entry_fee' ? eur(+f.det[k]) : W(f.det[k])]), [L('First seen', 'Zuerst gesehen'), ago(hours(f))]];
  const known = f.feat.filter(k => FEATURES[k]).map(k => P(FEATURES[k])), more = f.tags.filter(t => !SAME.test(t)).map(W).filter(t => !known.includes(t)), place = [f.street, [f.plz, 'Berlin'].filter(Boolean).join(' ') + (f.locality ? ` (${f.locality})` : '')].filter(Boolean).join(', ');
  return `<button class="x" data-a="close" aria-label="${L('Close', 'Schließen')}">×</button>${f.photos.length ? `<div class="gal" tabindex="0" role="group" aria-label="${L('Photos', 'Fotos')}">${f.photos.map((x, i) => `<figure>${pic(f, 150, i)}<figcaption>${esc([x.t, `${i + 1} / ${f.photos.length}`].filter(Boolean).join(', '))}</figcaption></figure>`).join('')}</div>` : drawing(f, 150)}<div class="dlg"><div><h2 id="dt">${esc(title(f))}</h2>${f.head ? `<p lang="de">${esc(f.head)}</p>` : ''}<p>${f.street ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${f.street}, ${f.plz ?? ''} Berlin`)}" target="_blank" rel="noopener noreferrer">${esc(place)}</a>` : esc(place)}</p><div class="own" style="margin-top:8px">${mark(f)}<div>${esc(f.who)} (${P(TYPES[f.type])})${LOGOS[f.landlord] ? `<br><span class="hint">Logo © ${esc(f.who)}. ${L('This site is not connected to the landlord.', 'Diese Seite gehört nicht zum Vermieter.')}</span>` : ''}</div></div></div>
<div><div class="big" style="font-size:30px;font-weight:600;margin-bottom:10px">${eur(f.warm ?? f.cold)}${f.warm != null ? ' warm' : f.cold != null ? L(' cold', ' kalt') : ''}</div>${costs.length > 1 ? `<div class="bar" aria-hidden="true">${costs.map(c => `<span style="width:${c[2] / sum * 100}%;background:${c[0]}"></span>`).join('')}</div><div class="costs">${costs.map(c => `<span><i style="background:${c[0]}"></i>${c[1]} ${eur(c[2])}</span>`).join('')}</div>` : ''}</div>
${fits(f).length ? `<div><h3 style="margin-bottom:8px">${L('Does it fit you?', 'Passt sie zu dir?')}</h3><ul class="chk">${fits(f).map(x => `<li class="${x[0] ? 'good' : 'warn'}">${esc(x[1])}</li>`).join('')}</ul></div>` : ''}
<dl>${facts.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>${known.length || more.length ? `<p>${esc([...known, ...more].join(', '))}</p>` : ''}${f.text ? `<div><h3 style="margin-bottom:8px">${L('Description', 'Beschreibung')}</h3><p class="desc" lang="de">${esc(f.text)}</p><p class="hint">${L('Text and photos:', 'Text und Fotos:')} ${esc(f.who)}</p></div>` : f.photos.length ? '' : `<p class="hint">${L('Photos and description are only on the original page.', 'Fotos und Beschreibung gibt es nur im Originalinserat.')}</p>`}
<div class="acts">${applyButton(f)}<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${L('Open the original listing', 'Originalinserat öffnen')}</a><button data-a="hide" data-id="${f.id}">${L('Hide this flat', 'Wohnung ausblenden')}</button></div></div>`;
}
const prepare = f => `<button class="x" data-a="close" aria-label="${L('Close', 'Schließen')}">×</button><div class="dlg"><h2 id="dt" style="padding-right:50px">${L('Apply on the landlord’s site', 'Beim Vermieter bewerben')}</h2>
${f.wbsNeeded && !wbsFits(f, D.me.wbs) ? `<p class="warn">${esc(fits(f)[0][1])}</p>` : ''}<p>${L('1. Copy the text. 2. Paste it into the form on the landlord’s site and send it. 3. Come back and mark the flat as applied.', '1. Text kopieren. 2. Im Formular des Vermieters einfügen und absenden. 3. Hier als beworben markieren.')}</p>
<textarea id="ltr" rows="10" lang="de" ${f.limit ? `maxlength="${f.limit}"` : ''} aria-label="${L('Message', 'Nachricht')}">${esc(letter(f, D.me, isMember(f, D.me)))}</textarea>${f.limit ? `<p class="hint">${L(`This landlord’s form takes at most ${f.limit} characters.`, `Das Formular dieses Vermieters erlaubt höchstens ${f.limit} Zeichen.`)}</p>` : ''}${D.me.name && D.me.phone ? '' : `<p class="warn">${L('Your name or phone number is missing. Add it under Account.', 'Name oder Telefonnummer fehlt. Bitte unter „Konto“ ergänzen.')}</p>`}
<p>${schufaFresh(D.me.schufaDate) || !D.me.schufaDate ? '' : schufaNote(D.me.schufaDate)}</p>${D.me.schufaFile ? `<p class="hint">${L('If the form asks for a SCHUFA report:', 'Falls das Formular eine SCHUFA-Auskunft verlangt:')} <button class="txt" data-a="getSchufa">${L('download your file', 'deine Datei herunterladen')}</button></p>` : ''}
<div class="acts"><button class="pri" data-a="copy">${L('Copy text', 'Text kopieren')}</button><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${L('Open the landlord’s page', 'Seite des Vermieters öffnen')}</a><button data-a="mark" data-id="${f.id}">${L('Mark as applied', 'Als beworben markieren')}</button></div></div>`;
const alertForm = () => { const p = parts(ui.F).map(x => x[0]); return `<form class="dlg" id="af"><h2 id="dt">${L('Email me new matches', 'Neue Treffer per E-Mail')}</h2><p>${esc(p.join(' · ') || L('All flats', 'Alle Wohnungen'))}</p>${field('a-name', 'Name', `value="${esc((p.slice(0, 2).join(', ') || L('All flats', 'Alle Wohnungen')).slice(0, 80))}" required maxlength="80"`)}<label class="f">${L('How often', 'Wie oft')}<select id="a-freq">${opt('now', L('Right away', 'Sofort'))}${opt('day', L('Once a day', 'Einmal täglich'))}</select></label><div class="acts"><button class="pri">${L('Save alert', 'Speichern')}</button><button type="button" data-a="close">${L('Cancel', 'Abbrechen')}</button></div></form>`; };

// ---------- sign in ----------
const foot = () => `<footer><span>Berlin Apartment Finder</span>${Object.keys(PAGES).map(k => `<a href="#${k}">${P(PAGES[k])}</a>`).join('')}</footer>`;
const page = () => { const k = location.hash.slice(1); return Object.hasOwn(PAGES, k) ? k : null; };
const FLAG = {
  de: '<path fill="#111" d="M0 0h24v6H0z"/><path fill="#d00" d="M0 5.400h24v5.400H0z"/><path fill="#ffce00" d="M0 10.700h24V16H0z"/>',
  en: `<path fill="#fff" d="M0 0h24v16H0z"/><path stroke="#b22234" stroke-width="1.240" d="${[0, 1, 2, 3, 4, 5, 6].map(i => `M0 ${(.62 + i * 2.46).toFixed(2)}h24`).join('')}"/><path fill="#3c3b6e" d="M0 0h10.500v8.600H0z"/><path stroke="#fff" stroke-width="1" stroke-linecap="round" d="${[1.7, 4.3, 6.9].flatMap(y => [1.700, 4.100, 6.500, 8.900].map(x => `M${x} ${y}h0`)).join('')}"/>`,
};
const langs = () => `<div id="lang" class="seg" role="group" aria-label="${L('Language', 'Sprache')}">${[['en', 'English'], ['de', 'Deutsch']].map(([k, n]) => `<button data-a="lang" data-v="${k}" lang="${k}" aria-label="${n}" title="${n}" aria-pressed="${ui.lang === k}"><svg viewBox="0 0 24 16" aria-hidden="true">${FLAG[k]}</svg></button>`).join('')}</div>`;
function login() {
  const mail = field('l-mail', L('Email', 'E-Mail'), 'type="email" required autocomplete="username"'), pw = fresh => field('l-pw', fresh ? L('New password, at least 10 characters', 'Neues Passwort, mindestens 10 Zeichen') : L('Password', 'Passwort'), `type="password" required ${fresh ? 'minlength="10" autocomplete="new-password"' : 'autocomplete="current-password"'}`);
  const link = (v, t) => `<button type="button" class="txt" data-a="screen" data-v="${v}" style="justify-self:start">${t}</button>`;
  const S = {
    login: [L('Sign in', 'Anmelden'), mail + pw(false), link('signup', L('I was invited: create my account', 'Ich wurde eingeladen: Konto anlegen')) + link('forgot', L('Forgot password', 'Passwort vergessen'))],
    signup: [L('Create account', 'Konto anlegen'), mail + pw(true), link('login', L('Back to sign in', 'Zurück zur Anmeldung'))],
    forgot: [L('Send me a link', 'Link senden'), mail, link('login', L('Back to sign in', 'Zurück zur Anmeldung'))],
    newpass: [L('Save password', 'Passwort speichern'), pw(true), ''],
  }[screen];
  return `<div id="login"><div class="art">${sky()}</div><form id="lf"><img src="icon.svg" alt="" width="64" height="64"><h1>Berlin Apartment Finder</h1><p>${L('Private site. Accounts are by invitation.', 'Private Seite. Konten nur auf Einladung.')}</p>${note ? `<p id="msg" role="alert" class="${note.bad ? 'err' : ''}">${esc(note.text)}</p>` : ''}${S[1]}<button class="pri">${S[0]}</button>${S[2]}<button type="button" class="txt" data-a="lang" data-v="${L('de', 'en')}" style="justify-self:start">${L('Deutsch', 'English')}</button></form></div>${foot()}`;
}
function hero() {
  const n = D.flats.filter(f => !f.gone && hours(f) < 24).length, F = ui.F, q = (t, a, v, ph) => `<label class="f">${t}<input ${a} value="${esc(v)}" placeholder="${ph}"></label>`;
  return `<section id="hero">${sky()}<div class="w"><h1>${L('Find your next home in Berlin', 'Finde dein Zuhause in Berlin')}</h1><p>${L(`${n} new flats in the last 24 hours`, `${n} neue Wohnungen in den letzten 24 Stunden`)}</p></div></section>
<div id="quick">${q(L('Warm rent up to', 'Warmmiete bis'), 'inputmode="decimal" data-r="warm" data-i="1"', F.r.warm?.[1] || '', '€')}${q(L('Rooms from', 'Zimmer ab'), 'inputmode="decimal" data-r="rooms" data-i="0"', F.r.rooms?.[0] || '', '2')}${q(L('Near', 'In der Nähe von'), 'list="places" data-s="near"', F.near, L('Postal code or place', 'PLZ oder Ort'))}${q(L('Within km', 'Umkreis in km'), 'inputmode="decimal" data-s="km"', F.km, '5')}<button class="pri" data-a="toRes">${L('Show flats', 'Wohnungen zeigen')}</button>${wbsPick()}</div>`;
}
const badge = () => { const n = document.querySelector('nav [data-v=apps]'); n?.querySelector('.n')?.remove(); if (n && D.apps.length) n.insertAdjacentHTML('beforeend', `<span class="n">${D.apps.length}</span>`); const c = document.querySelector('nav [data-v=account]'), k = D.messages?.filter(m => !m.done).length; if (c && k) c.insertAdjacentHTML('beforeend', `<span class="n">${k}<span class="sr"> ${L('new messages', 'neue Nachrichten')}</span></span>`); };
/** Contact page: what was typed survives a change of role, topic or language. */
let ct = { role: 'landlord', topic: 'list', sent: false, error: '' };
const TYPED = ['m-name', 'm-org', 'm-mail', 'm-body'], typed = {};
function draw() {
  for (const id of TYPED) if ($(id)) typed[id] = $(id).value;
  drawAll();
  for (const id of TYPED) if ($(id)) $(id).value = typed[id] ?? '';
}
function drawAll() {
  document.documentElement.lang = ui.lang; remember();
  if (page()) { $('app').innerHTML = `<header id="top"><div><a id="logo" href="#">${LOGO}<span>Berlin Apartment Finder</span></a>${langs()}</div></header><main class="doc ${page()}"><p><a href="#">${L('Back', 'Zurück')}</a></p><h1>${P(PAGES[page()])}</h1>${page() === 'contact' ? contact(ct, L, esc, demo || config.contactForm) : legal(page(), L)}</main>${foot()}`; return; }
  if (screen === 'load') { $('app').innerHTML = `<p class="busy" role="status">${L('Loading flats', 'Wohnungen werden geladen')}</p>`; return; }
  if (screen !== 'in') { $('app').innerHTML = login(); return; }
  if (!V[ui.view]) ui.view = 'flats';
  const tabs = [['flats', 'Flats', 'Wohnungen', 'flats'], ['alerts', 'Alerts', 'Suchen', 'alerts'], ['apps', 'Applications', 'Bewerbungen', 'apps'], ['account', 'Account', 'Konto', 'settings']];
  $('app').innerHTML = `${demo ? `<div id="sample">${L('Demo: every flat, price and person is made up. Nothing is sent.', 'Demo: Alle Wohnungen, Preise und Personen sind erfunden. Es wird nichts versendet.')}</div>` : ''}
<header id="top"><div><div id="logo">${LOGO}<span>Berlin Apartment Finder</span></div><nav aria-label="${L('Main', 'Hauptmenü')}">${tabs.map(t => `<button data-a="go" data-v="${t[0]}"${ui.view === t[0] ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${ico[t[3]]}"/></svg><span>${L(t[1], t[2])}</span></button>`).join('')}</nav>
${langs()}</div></header>${ui.view === 'flats' ? hero() : ''}<main>${V[ui.view]()}</main>${foot()}`;
  badge();
  if (ui.view === 'flats') results(); else $('app').querySelector('main').classList.add('narrow');
}

// ---------- actions ----------
let timer, undo;
function toast(text, back, ms = 6000) {
  clearTimeout(timer); undo = back;
  $('toast').innerHTML = `<span>${esc(text)}</span>${back ? `<button data-a="undo">${L('Undo', 'Rückgängig')}</button>` : ''}`; $('toast').hidden = false;
  timer = setTimeout(() => { $('toast').hidden = true; }, ms);
}
const dialog = html => { $('dlg').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; };
const refresh = () => { const y = scrollY; if (page()) return; if (screen === 'in' && ui.view === 'flats') { remember(); results(true); badge(); } else draw(); scrollTo(0, y); };
const closeFilters = () => { $('filters')?.classList.remove('open'); document.body.style.overflow = ''; };
const sync = () => { for (const e of document.querySelectorAll('#quick input:not([data-w]),#filters [data-r],#filters [data-s]')) if (e !== document.activeElement) { const d = e.dataset; e.value = d.s ? ui.F[d.s] : ui.F.r[d.r]?.[d.i] || ''; } for (const b of document.querySelectorAll('[data-w]')) b.checked = ui.F.wbs !== 'no'; };
const refilter = () => { $('filters').innerHTML = filterPanel(); sync(); fitNext = true; selected = []; remember(); results(); };
async function enter() {
  screen = 'load'; draw(); await store.load(); screen = 'in'; ui.lang = D.me.lang ?? ui.lang; note = ''; fitNext = true; draw();
  const id = location.hash.match(/^#flat-(\d+)$/)?.[1]; if (id) { const f = flat(id); f ? dialog(detail(f)) : toast(L('This flat is no longer listed.', 'Diese Wohnung ist nicht mehr inseriert.')); history.replaceState(null, '', location.pathname + location.search); }
}

const A = {
  group: ({ v }) => { const d = $('g-' + v); d.open = true; d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); d.querySelector('summary').focus({ preventScroll: true }); },
  go(d) { closeFilters(); ui.view = d.v; fitNext = true; draw(); scrollTo(0, 0); },
  async lang(d) { ui.lang = d.v; if (screen === 'in') { D.me.lang = d.v; draw(); await store.saveProfile({ lang: d.v }); } else draw(); },
  screen(d) { screen = d.v; note = ''; draw(); },
  mode(d) { ui.map = !!d.v; fitNext = true; selected = []; remember(); results(); }, unpick() { selected = []; results(true); },
  more() { shown += 60; results(true); }, toRes() { $('res').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  reset() { ui.F = { ...startFilter(), sort: ui.F.sort }; refilter(); },
  openf() { $('filters').classList.add('open'); document.body.style.overflow = 'hidden'; $('closef').focus(); }, closef() { closeFilters(); $('openf')?.focus(); },
  chip({ k, v }) { const F = ui.F; if (k === 'r') delete F.r[v]; else if (k === 'unk') F.unk = true; else if (k === 'wbs') F.wbs = 'no'; else if (Array.isArray(F[k])) F[k] = F[k].filter(x => String(x) !== v); else F[k] = typeof F[k] === 'boolean' ? false : ''; refilter(); },
  wbsOn() { ui.F.wbs = ''; refilter(); }, wbsInfo() { dialog(wbsInfo()); },
  again() { ct = { ...ct, sent: false, error: '' }; draw(); $('m-body').focus(); },
  async msgDone(d) { const m = D.messages.find(x => x.id === +d.id); await store.setMessage(m.id, !m.done); draw(); },
  msgAsk(d) { dialog(`<div class="dlg"><h2 id="dt">${L('Delete this message?', 'Diese Nachricht löschen?')}</h2><p>${L('It cannot be restored. Keep messages from landlords that you may need as proof.', 'Sie lässt sich nicht wiederherstellen. Nachrichten von Vermietern, die als Nachweis dienen können, solltest du behalten.')}</p><div class="acts"><button class="pri" data-a="msgDel" data-id="${+d.id}">${L('Delete', 'Löschen')}</button><button data-a="close">${L('Cancel', 'Abbrechen')}</button></div></div>`); },
  async msgDel(d) { await store.delMessage(+d.id); $('dlg').close(); draw(); toast(L('Message deleted.', 'Nachricht gelöscht.')); },
  maps(d) { ui.maps = d.v; resetMap(); fitNext = true; draw(); },
  async getSchufa() { const b = await store.getSchufa(), a = document.createElement('a'), ext = { 'application/pdf': 'pdf', 'image/png': 'png' }[b.type] ?? 'jpg'; a.href = URL.createObjectURL(b); a.download = 'SCHUFA.' + ext; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); },
  async delSchufa() { const old = await store.getSchufa(); await store.delSchufa(); draw(); toast(L('File deleted.', 'Datei gelöscht.'), async () => { await store.setSchufa(old); draw(); }); },
  open(d) { dialog(detail(flat(d.id))); }, close() { $('dlg').close(); }, apply(d) { dialog(prepare(flat(d.id))); },
  async save(d) { const id = +d.id; await store.mark(id, 'saved', !D.saved.includes(id)); refresh(); },
  async hide(d) { const id = +d.id; $('dlg').close(); await store.mark(id, 'hidden', true); refresh(); toast(L('Flat hidden.', 'Wohnung ausgeblendet.'), async () => { await store.mark(id, 'hidden', false); refresh(); }); },
  async unhide() { for (const id of [...D.hidden]) await store.mark(id, 'hidden', false); refresh(); },
  async copy() { const t = $('ltr'); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } document.querySelector('[data-a=copy]').textContent = L('Copied', 'Kopiert'); },
  async mark(d) { const id = +d.id; await store.addApp(id); $('dlg').close(); refresh(); toast(L('Marked as applied.', 'Als beworben markiert.'), async () => { await store.delApp(id); refresh(); }); },
  async undo() { clearTimeout(timer); $('toast').hidden = true; const u = undo; undo = null; await u?.(); },
  mkalert() { dialog(alertForm()); },
  editA(d) { ui.F = { ...blankFilter(), ...clone(D.alerts.find(a => a.id === +d.id).filter) }; A.go({ v: 'flats' }); },
  async delA(d) { const a = D.alerts.find(x => x.id === +d.id); await store.delAlert(a.id); refresh(); toast(L('Alert deleted.', 'Suche gelöscht.'), async () => { await store.addAlert({ name: a.name, filter: a.filter, on: a.on, freq: a.freq }); refresh(); }); },
  async uninvite(d) { await store.uninvite(d.v); draw(); toast(L('Access removed.', 'Zugang entfernt.'), async () => { await store.invite(d.v); draw(); }); },
  async out() { await store.signOut(); if (demo) return toast(L('The demo has no sign-in.', 'Die Demo hat keine Anmeldung.')); screen = 'login'; for (const k of ['flats', 'alerts', 'apps', 'saved', 'hidden']) D[k] = []; D.me = null; draw(); scrollTo(0, 0); },
};
const forms = {
  async lf() {
    const mail = $('l-mail')?.value.trim(), pw = $('l-pw')?.value;
    if (screen === 'forgot') { await store.forgot(mail); note = { text: L('If this address has an account, a link is on its way.', 'Falls es zu dieser Adresse ein Konto gibt, ist ein Link unterwegs.') }; screen = 'login'; return draw(); }
    if (screen === 'signup') { if (!await store.signUp(mail, pw)) { note = { text: L('Please confirm your address with the link we sent you.', 'Bitte bestätige deine Adresse über den Link, den wir dir geschickt haben.') }; screen = 'login'; return draw(); } }
    else if (screen === 'newpass') { await store.password(pw); await store.start(); } else await store.signIn(mail, pw);
    await enter();
  },
  async af() { await store.addAlert({ name: $('a-name').value.trim() || L('Alert', 'Suche'), filter: clone(ui.F), on: true, freq: $('a-freq').value }); $('dlg').close(); toast(L('Alert saved.', 'Suche gespeichert.')); },
  async pf(form) {
    const n = id => $(id).value === '' ? null : Math.round(+$(id).value), msg = $('p-msg').value.trim();
    await store.saveProfile({ name: $('p-name').value.trim(), phone: $('p-phone').value.trim(), people: n('p-people'), income: n('p-income'), wbs: $('p-wbs').value, schufaDate: $('p-schufa').value || null, message: msg === TEMPLATE ? '' : msg, memberOf: [...form.querySelectorAll('[name=coop]:checked')].map(c => c.value) });
    toast(L('Saved.', 'Gespeichert.'));
  },
  async mf() {
    const v = id => $(id)?.value.trim() ?? '';
    try { await store.send({ role: ct.role, topic: ct.topic, name: v('m-name'), org: v('m-org'), email: v('m-mail'), body: v('m-body'), website: v('m-web') }); $('m-body').value = ''; ct = { ...ct, sent: true, error: '' }; }
    catch (e) { console.error(e); ct.error = /too many/.test(e?.message) ? L('Too many messages today. Please write an email to info@berlinapartmentfinder.de.', 'Heute gab es zu viele Nachrichten. Bitte schreib eine E-Mail an info@berlinapartmentfinder.de.') : L('Your message was not sent. Please try again, or write an email to info@berlinapartmentfinder.de.', 'Die Nachricht wurde nicht gesendet. Bitte versuche es erneut oder schreib eine E-Mail an info@berlinapartmentfinder.de.'); }
    draw(); if (ct.sent) scrollTo(0, 0);
  },
  async cf(form) { await store.password($('c-pw').value); form.reset(); toast(L('Password changed.', 'Passwort geändert.')); },
  async iv() { const m = $('i-mail').value.trim().toLowerCase(); await store.invite(m); draw(); toast(L('Added. Your friend can now create an account.', 'Hinzugefügt. Ein Konto kann jetzt angelegt werden.')); },
};
/** What went wrong, in words a person can act on. */
function problem(e) {
  const c = e?.code ?? '', m = e?.message ?? '';
  if (c === 'invalid_credentials') return L('Email or password is wrong.', 'E-Mail oder Passwort ist falsch.');
  if (c === 'email_not_confirmed') return L('Please confirm your email address first.', 'Bitte bestätige zuerst deine E-Mail-Adresse.');
  if (/not invited|saving new user/i.test(m)) return L('This address has not been invited.', 'Diese Adresse wurde nicht eingeladen.');
  if (c === 'user_already_exists') return L('This address already has an account. Please sign in.', 'Zu dieser Adresse gibt es schon ein Konto. Bitte melde dich an.');
  if (c === 'weak_password') return L('Please choose a longer or less common password.', 'Bitte wähle ein längeres oder selteneres Passwort.');
  if (/rate_limit/.test(c)) return L('Too many attempts. Please try again later.', 'Zu viele Versuche. Bitte später erneut versuchen.');
  return L('That did not work. Please check your connection and try again.', 'Das hat nicht geklappt. Bitte prüfe die Verbindung und versuche es erneut.');
}
const guard = async run => { try { await run(); } catch (e) { console.error(e); if (screen === 'in') toast(problem(e)); else { note = { bad: true, text: problem(e) }; if (screen === 'load') screen = 'login'; const m = $('l-mail')?.value; draw(); if (m && $('l-mail')) $('l-mail').value = m; } } };

addEventListener('click', e => { const b = e.target.closest?.('[data-a]'); if (b) guard(() => A[b.dataset.a](b.dataset)); else if (e.target === $('dlg')) $('dlg').close(); });
addEventListener('submit', e => { e.preventDefault(); const f = e.target, b = f.querySelector('button.pri,button:not([type])'); if (b?.disabled) return; if (b) b.disabled = true; guard(() => forms[f.id](f)).finally(() => { if (b) b.disabled = false; }); });
addEventListener('toggle', e => { const i = e.target.dataset?.d; if (i != null) { openGroups = openGroups.filter(x => x !== +i); if (e.target.open) openGroups.push(+i); } }, true);
addEventListener('input', e => {
  const t = e.target, d = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value, F = ui.F;
  if (d.w) F.wbs = v ? '' : 'no';
  else if (d.s) F[d.s] = v;
  else if (d.r) { const r = [...(F.r[d.r] ?? ['', ''])]; r[d.i] = v; if (r[0] || r[1]) F.r[d.r] = r; else delete F.r[d.r]; }
  else if (d.f) { const x = d.f === 'd' ? +d.v : d.v; F[d.f] = Array.isArray(F[d.f]) ? v ? [...F[d.f], x] : F[d.f].filter(y => y !== x) : v; }
  else return;
  fitNext = d.s === 'near' || d.s === 'km'; remember(); sync(); results(); if (d.s === 'sort') $('sort').focus();
});
addEventListener('change', e => {
  const t = e.target, d = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.name === 'role') { ct = { ...ct, role: t.value, topic: Object.keys(TOPICS[t.value])[0], error: '' }; draw(); document.querySelector('[name=role]:checked').focus(); }
  if (t.id === 'm-topic') { ct.topic = t.value; draw(); $('m-topic').focus(); }
  if (t.id === 'p-schufa') $('sf').innerHTML = schufaNote(v);
  if (t.id === 'schufa' && t.files[0]) {
    const f = t.files[0];
    if (!/^(application\/pdf|image\/(jpeg|png))$/.test(f.type) || f.size > 10485760) { t.value = ''; return toast(L('Please choose a PDF, JPG or PNG of up to 10 MB.', 'Bitte ein PDF, JPG oder PNG bis 10 MB wählen.')); }
    guard(async () => { toast(L('Uploading', 'Wird hochgeladen'), null, 60000); await store.setSchufa(f); draw(); toast(L('File saved.', 'Datei gespeichert.')); });
  }
  if (d.al) guard(() => store.setAlert(+d.id, { [d.al]: v }));
  if (d.ap) guard(async () => { await store.setApp(+d.id, { [d.ap]: d.ap === 'st' ? +v : v }); if (d.ap === 'st') draw(); });
});
addEventListener('keydown', e => { if (e.key === 'Escape' && $('filters')?.classList.contains('open')) A.closef(); });

// A photo that is gone or refused makes room for the next one, or for the drawing.
addEventListener('error', e => { const lg = e.target.dataset?.logo; if (lg) { badLogos.add(lg); const f = D?.flats?.find(x => x.landlord === lg); if (f) e.target.outerHTML = letterMark(f); return; } const id = e.target.dataset?.pic; if (!id) return; const f = flat(id), u = e.target.src, fig = e.target.closest('figure'); if (!f) return; f.photos = f.photos.filter(p => new URL(p.u, location.href).href !== u); if (fig && f.photos.length) fig.remove(); else if (fig) fig.closest('.gal').outerHTML = drawing(f, 150); else e.target.outerHTML = pic(f, e.target.closest('.thumb') ? 150 : undefined); }, true);
addEventListener('hashchange', () => { $('dlg').close(); if (location.hash === '' || page()) { fitNext = true; draw(); scrollTo(0, 0); } });

$('places').innerHTML = Object.keys(PLACES).map(p => `<option value="${p}">`).join('');
draw();
guard(async () => { if (await store.start()) { if (screen !== 'newpass') await enter(); } else if (screen === 'load') { screen = 'login'; draw(); } });
