// Exact positions from Berlin's official address list (open data, dl-de/zero-2-0).
// https://gdi.berlin.de/services/wfs/adressen_berlin
import { DISTRICTS } from './match.js';

const plain = s => s.toLowerCase().replace(/str(?:\.|asse)?(?=$|[\s-])/g, 'straße').replace(/[\s-]/g, '');
export function parseStreet(street) {
  const m = street?.match(/^(.*?\D)\s+(\d{1,4})\s*([a-zA-Z])?(?![a-zA-Z\d]|\.\s)/);
  return m ? { name: plain(m[1]), no: +m[2], letter: m[3]?.toUpperCase() ?? null } : null;
}
export const addressUrl = (no, plz) => 'https://gdi.berlin.de/services/wfs/adressen_berlin?' + new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'adressen_berlin:adressen_berlin', outputFormat: 'application/json', srsName: 'EPSG:4326', count: '3000', cql_filter: `hnr=${+no}` + (/^\d{5}$/.test(plz ?? '') ? ` AND plz='${plz}'` : '') });
/** The best match in the answer, or null when the address is not in the list. */
export function pickAddress(json, { name, no, letter }) {
  const c = (json.features ?? []).filter(f => f.properties.hnr === no && plain(f.properties.str_name) === name && f.geometry?.type === 'Point');
  const best = c.find(f => (f.properties.hnr_zusatz ?? null) === letter) ?? c.find(f => !f.properties.hnr_zusatz) ?? c[0];
  if (!best) return null;
  const d = DISTRICTS.indexOf(best.properties.bez_name);
  return { lat: best.geometry.coordinates[1], lng: best.geometry.coordinates[0], district: d < 0 ? null : d, locality: best.properties.ort_name ?? null };
}
