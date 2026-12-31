// Approximate travel time by public transport, worked out on the device. No place is sent anywhere.
// site/data/transit.json: stops and lines of a normal weekday, 7 to 9 in the morning, from VBB timetable data (CC BY).
import { km, locate } from './match.js';

const WALK = 15.5; // minutes per km in a straight line, detours included
const NEAR = 1.2, CHANGE = 0.35; // km on foot to a stop, and between two stops
let net;
export function useNetwork(data) {
  const at = data.stops.map(s => [(s[0] + 523000) / 1e4, (s[1] + 130000) / 1e4]), on = at.map(() => []), cells = new Map();
  at.forEach((p, i) => { const k = cell(p); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); });
  // Lines that share the next stop share the wait: on the Stadtbahn, people take whichever S-Bahn comes first.
  const often = new Map(), pair = (l, i) => l[2][i] * 1e4 + l[2][i + 1];
  data.lines.forEach((l, n) => l[2].forEach((s, i) => { on[s].push([n, i]); if (i < l[3].length) often.set(pair(l, i), (often.get(pair(l, i)) ?? 0) + 1 / l[1]); }));
  const wait = data.lines.map(l => l[3].map((_, i) => Math.min(10, .5 / often.get(pair(l, i))) + 1));
  net = { at, on, cells, lines: data.lines, wait, names: data.names };
}
const cell = p => Math.floor(p[0] * 80) + ',' + Math.floor(p[1] * 50); // about 1.4 km each way
const around = (p, max) => { const [a, b] = cell(p).split(',').map(Number), o = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of net.cells.get(`${a + i},${b + j}`) ?? []) { const d = km(p, net.at[s]); if (d <= max) o.push([s, d]); } return o; };
export const stationNames = () => net ? Object.keys(net.names) : [];
/** A postal code, a known place or a train station. */
export function place(s) {
  const k = (s || '').trim().toLowerCase(), hit = locate(s); if (hit || !net || !k) return hit;
  const n = Object.keys(net.names).find(x => x.toLowerCase() === k || x.toLowerCase().replace(/^(s\+u|s|u) /, '') === k);
  return n ? net.at[net.names[n]] : null;
}
/** Minutes from anywhere to this place in the morning, or null when there is no reasonable way. */
export function travelTo(goal) {
  const best = new Float64Array(net.at.length).fill(Infinity), done = new Uint8Array(best.length), q = [], LIMIT = 150;
  const put = (s, t) => { if (t < best[s] && t < LIMIT) { best[s] = t; (q[t | 0] ??= []).push(s); } };
  for (const [s, d] of around(goal, NEAR)) put(s, d * WALK);
  // Searched backwards from the goal. Buckets of one minute are exact enough here.
  for (let m = 0; m < LIMIT; m++) for (let i = 0; i < (q[m]?.length ?? 0); i++) {
    const s = q[m][i]; if (done[s] || best[s] < m) continue; done[s] = 1; const t = best[s];
    for (const [n, at] of net.on[s]) { const [, , stops, ride] = net.lines[n], wait = net.wait[n]; let x = t; for (let j = at - 1; j >= 0; j--) { x += ride[j] / 10; put(stops[j], x + wait[j]); } }
    for (const [o, d] of around(net.at[s], CHANGE)) if (o !== s) put(o, t + d * WALK);
  }
  return from => {
    if (!from) return null;
    const walk = km(from, goal) * WALK; let r = walk <= 45 ? walk : Infinity;
    for (const [s, d] of around(from, NEAR)) r = Math.min(r, best[s] + d * WALK);
    return r === Infinity ? null : Math.max(1, Math.round(r));
  };
}
