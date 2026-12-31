// Sample data for trying the site without a database (add ?demo to the address). None of these flats exist.
import { PLZ } from './places.js';
const RAW=[
['WG „Bremer Höhe“','coop','10439',6,2,58,452,118,64,3,5,1904,46,'balcony cellar bath','',1550,2,'one',112],
['GESOBAU','state','13347',4,3,74,612,161,88,2,5,1928,31,'balcony cellar lift','140 160',0,3,'one',98],
['STADT UND LAND','state','12043',5,1.5,44,388,97,51,4,5,1910,20,'cellar','',0,5,'one',128],
['Vonovia','priv','12157',10,3,82,1148,205,96,1,4,1936,60,'balcony kitchen cellar','',0,6,'one',134],
['WBM','state','10247',1,2,55,597,132,60,6,11,1974,38,'lift balcony step','100 140',0,8,'one',79],
['Gewobag','state','10965',1,4,101,1010,242,118,3,5,1899,75,'balcony cellar bath','',0,9,'site',121],
['Charlottenburger Baugenossenschaft','coop','13629',8,2.5,66,488,139,74,2,4,1931,52,'balcony garden cellar','',2100,12,'one',105],
['degewo','state','12679',3,3,71,441,168,82,8,11,1985,24,'balcony lift step','',0,14,'one',74],
['HOWOGE','state','10318',2,4,94,846,198,71,3,6,2021,40,'balcony lift step guest parking','140 160 180',0,18,'one',48],
['Erste Wohnungsgenossenschaft Berlin-Pankow','coop','13187',6,3,79,569,155,80,1,4,1957,68,'balcony garden cellar bath','',1860,22,'site',96],
['Deutsche Wohnen','priv','12353',5,2,61,690,151,77,9,14,1969,15,'balcony lift','',0,26,'site',117],
['Köpenick Nord','coop','12459',11,2,52,372,104,58,2,3,1929,45,'cellar garden','',1240,30,'one',null],
['GESOBAU','state','13439',7,3.5,86,533,206,99,12,16,1967,33,'balcony lift step','100',0,34,'one',89],
['Covivio','priv','10585',0,2,64,1012,170,81,4,5,1907,18,'balcony kitchen lift','',0,40,'one',141],
['Berliner Bau- und Wohnungsgenossenschaft von 1892','coop','14163',9,3,77,601,149,83,0,2,1932,90,'garden cellar bath step','',2600,44,'one',109],
['WBM','state','10115',4,1,34,391,82,38,5,7,2019,28,'lift step kitchen','',0,49,'one',45],
['Friedenshort','coop','12627',3,4,88,498,190,92,4,6,1988,36,'balcony lift cellar guest','',1700,54,'one',72],
['HOWOGE','state','10365',2,1,36,297,88,42,7,10,1976,22,'lift','100 140',0,61,'one',83],
['Charlottenburger Baugenossenschaft','coop','13581',8,3,73,526,150,86,1,4,1955,58,'balcony bath cellar','',2100,70,'one',118],
['Vonovia','priv','10715',0,3,91,1420,221,104,3,5,1912,48,'balcony kitchen bath cellar','',0,75,'one',152],
['Märkische Scholle','coop','12099',10,2,56,417,120,63,2,3,1938,41,'balcony garden','',1500,80,'site',88],
['STADT UND LAND','state','12487',11,3,76,684,164,72,2,5,2016,30,'balcony lift step parking','160 180 220',0,90,'one',51],
['Freie Scholle','coop','13509',7,2,54,null,null,null,0,2,1926,null,'garden cellar step','',1800,96,'site',null],
['Deutsche Wohnen','priv','12207',9,4,108,1339,260,130,1,3,1961,80,'balcony garden guest parking','',0,110,'site',136]];

const IDS = {'WG „Bremer Höhe“':'bremer-hoehe','Charlottenburger Baugenossenschaft':'charlottenburger','Erste Wohnungsgenossenschaft Berlin-Pankow':'ewg-pankow','Berliner Bau- und Wohnungsgenossenschaft von 1892':'1892','STADT UND LAND':'stadt-und-land','Deutsche Wohnen':'deutsche-wohnen','Köpenick Nord':'koepenick-nord','Märkische Scholle':'maerkische-scholle','Freie Scholle':'freie-scholle'};
const now = Date.now(), day = 864e5;
const landlords = [], flats = RAW.map(([who, type, plz, d, rooms, size, cold, nk, heat, floor, floors, year, free, f, w, shares, ago, , energy], i) => {
  const landlord = IDS[who] ?? who.toLowerCase();
  if (!landlords.some(l => l.id === landlord)) landlords.push({ id: landlord, name: who, type });
  return { id: i + 1, url: 'https://example.org/', landlord, who, type, limit: null, plz, d, rooms, size, cold, nk, heat, warm: cold == null ? null : cold + nk + heat, sqm: cold == null ? null : cold / size, floor, floors, year, energy, shares: shares || null, free: free == null ? null : new Date(now + free * day).toISOString().slice(0, 10), feat: f.split(' ').filter(Boolean), wbsNeeded: !!w, wbs: w ? w.split(' ') : [], street: i % 3 ? `Musterstraße ${i + 1}` : null, locality: null, deposit: cold == null ? null : cold * 3, ecl: [null, 'B', 'D', 'C'][i % 4], minAge: i === 7 ? 60 : null, det: { energy_source: 'Fernwärme', certificate: 'verbrauch', kind: 'Etagenwohnung' }, tags: ['Fahrstuhl', 'Handtuchheizkörper'], seen: now - ago * 36e5,
    head: 'Musterwohnung', text: i % 2 ? null : 'Helle Musterwohnung in ruhiger Lage.\nDiese Beschreibung ist erfunden.', photos: i % 3 ? [] : [{ u: 'icon.svg', t: 'Muster' }, { u: 'missing.jpg' }], at: i % 3 ? [PLZ[plz][0] + .004, PLZ[plz][1] - .006] : null, membersOnly: i === 6, watch: false };
});

landlords.push({ id: 'muster', name: 'Mustergenossenschaft', type: 'coop' });
flats.push({ ...flats[0], id: 99, landlord: 'muster', who: 'Mustergenossenschaft', plz: null, d: null, rooms: null, size: null, cold: null, nk: null, heat: null, warm: null, sqm: null, floor: null, floors: null, year: null, energy: null, shares: null, free: null, feat: [], street: null, deposit: null, ecl: null, det: { watch: '1' }, tags: [], head: null, text: null, photos: [], at: null, watch: true });

/** Same functions as the real store, but only in memory. */
export function demoStore() {
  const d = {
    demo: true, flats, landlords, people: null, checks: null, messages: [], devices: [], others: [{ id: 'u2', name: 'Mia Sample' }, { id: 'u3', name: 'Ben' }],
    shares: [{ id: 1, mine: false, from: 'Mia Sample', to: 'u1', flat: 5, note: 'Near the park, and quiet!', at: now - 2 * 36e5, seen: false }],
    me: { email: 'alex@example.org', lang: 'en', name: 'Alex Sample', phone: '030 555 0147', people: 2, income: 3100, wbs: '', message: '', memberOf: ['bremer-hoehe'], schufaDate: null, schufaFile: null, wishes: { warm: '1000', size: '50', rooms: '2', work: 'Alexanderplatz', trip: '35' }, since: now - 30 * 36e5, owner: false },
    alerts: [{ id: 1, name: '2+ rooms near Prenzlauer Berg', filter: { r: { warm: ['', '900'], rooms: ['2', ''] }, near: '10439', km: '8' }, on: true, freq: 'now' }],
    apps: [{ id: 7, st: 1, at: now - 3 * day, note: '' }], saved: [3], hidden: [],
  };
  let n = 100;
  return {
    data: d, async start() { return true; }, async load() {}, async signOut() {}, async claimMap() { return false; },
    async saveProfile(p) { Object.assign(d.me, p); },
    async setSchufa(file) { d.me.schufaFile = { path: file.name, at: Date.now(), size: file.size, file }; }, async getSchufa() { return d.me.schufaFile.file; }, async delSchufa() { d.me.schufaFile = null; },
    async addAlert(a) { d.alerts.unshift({ ...a, id: ++n }); }, async setAlert(id, p) { Object.assign(d.alerts.find(a => a.id === id), p); }, async delAlert(id) { d.alerts = d.alerts.filter(a => a.id !== id); },
    async addApp(id) { d.apps.unshift({ id, st: 0, at: Date.now(), note: '' }); }, async setApp(id, p) { Object.assign(d.apps.find(a => a.id === id), p); }, async delApp(id) { d.apps = d.apps.filter(a => a.id !== id); },
    async send(m) { d.messages.unshift({ ...m, id: ++n, at: Date.now(), done: false }); }, async setMessage(id, done) { d.messages.find(m => m.id === id).done = done; }, async delMessage(id) { d.messages = d.messages.filter(m => m.id !== id); },
    async stay() {}, async pushKey() { return null; }, async addDevice() {}, async delDevice() {},
    async share(to, flat, note) { d.shares.unshift({ id: ++n, mine: true, from: d.me.name, to, flat, note, at: Date.now(), seen: false }); }, async seenShare(id) { d.shares.find(x => x.id === id).seen = true; }, async delShare(id) { d.shares = d.shares.filter(x => x.id !== id); },
    async mark(id, kind, on) { d[kind] = d[kind].filter(x => x !== id); if (on) d[kind].push(id); },
  };
}
