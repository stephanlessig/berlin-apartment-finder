import { PLZ } from './places.js';

/** One entry per place: the exact address where it is known, otherwise the middle of the postal code area. */
export function groups(flats) {
  const m = new Map();
  for (const f of flats) {
    const at = f.at ?? PLZ[f.plz]; if (!at) continue;
    const key = f.at ? at.map(x => x.toFixed(5)).join() : f.plz;
    m.has(key) ? m.get(key).flats.push(f) : m.set(key, { key, at, approx: !f.at, flats: [f] });
  }
  return [...m.values()];
}

/** Position in pixels on a web map at this zoom level. */
const pixel = ([lat, lng], zoom) => { const s = 256 * 2 ** zoom, y = Math.sin(lat * Math.PI / 180); return [(lng + 180) / 360 * s, (.5 - Math.log((1 + y) / (1 - y)) / (4 * Math.PI)) * s]; };

/** Places whose pins would cover each other are shown as one pin. A picked place keeps its own pin. */
export function clusters(gs, zoom, picked = []) {
  const out = [];
  for (const g of [...gs].sort((a, b) => b.flats.length - a.flats.length)) {
    const p = pixel(g.at, zoom), alone = picked.includes(g.key);
    const near = !alone && out.find(c => !c.alone && Math.abs(c.p[0] - p[0]) < 58 && Math.abs(c.p[1] - p[1]) < 34);
    if (near) { near.places.push(g); near.flats.push(...g.flats); near.approx &&= g.approx; } else out.push({ p, alone, at: g.at, approx: g.approx, places: [g], flats: [...g.flats] });
  }
  return out;
}
