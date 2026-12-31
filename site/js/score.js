// How well a flat fits a person's wishes, from 0 to 100. Details the landlord leaves out are named, never counted against the flat.
import { distance, locate, num } from './match.js';

/** W = { warm, size, rooms, near, km, work, trip }. Each part: { k, have, want, points 0..1 or null }. */
export function score(f, W = {}, minutes) {
  const o = [], add = (k, have, want, miss) => o.push({ k, have, want, points: have == null ? null : Math.max(0, Math.min(1, 1 - miss)) });
  const warm = num(W.warm), size = num(W.size), rooms = num(W.rooms), far = num(W.km), trip = num(W.trip), near = locate(W.near);
  // Nothing is lost while a wish is met. After that, points fall evenly until none are left.
  if (warm) add('warm', f.warm, warm, (f.warm / warm - 1) / .3); // 30 % too expensive
  if (size) add('size', f.size, size, (1 - f.size / size) / .3); // 30 % too small
  if (rooms) add('rooms', f.rooms, rooms, (rooms - f.rooms) / 1.5); // 1.5 rooms too few
  if (near && far) { const x = distance(f, near); add('area', x, far, (x / far - 1)); } // twice as far
  if (trip && minutes) { const x = minutes(f); add('trip', x, trip, (x / trip - 1) / .5); } // half as long again
  const known = o.filter(x => x.points != null);
  return { parts: o, known: known.length, pct: known.length ? Math.round(known.reduce((a, x) => a + x.points, 0) / known.length * 100) : null };
}
