import { PLZ } from './places.js';

/** Flats in the same postal code share one pin, since landlords' exact addresses are not stored. */
export function groups(flats) {
  const m = new Map();
  for (const f of flats) if (PLZ[f.plz]) m.has(f.plz) ? m.get(f.plz).flats.push(f) : m.set(f.plz, { plz: f.plz, at: PLZ[f.plz], flats: [f] });
  return [...m.values()];
}
