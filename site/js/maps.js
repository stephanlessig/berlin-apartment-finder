// One map per visit: Google Maps while free loads are left, otherwise OpenStreetMap.
// The map object is created once and then reused, because Google counts every new map as a load.
import { clusters, groups } from './maps-groups.js';

const BERLIN = [52.515, 13.4];
let map = null, starting = null, host = null, wanted = null, drawnAt = null;

const script = src => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = no; document.head.append(s); });

/** One dot per room, half a dot for a half room. Very large flats get six dots and a plus. */
function dots(rooms) {
  const row = document.createElement('span'), n = Math.min(Math.floor(rooms || 0), 6); row.className = 'dots';
  for (let i = 0; i < n; i++) row.append(document.createElement('b'));
  if (rooms >= 7) row.append('+'); else if (rooms % 1) { const h = document.createElement('b'); h.className = 'half'; row.append(h); }
  return row;
}
function pinButton(c, view) {
  const b = document.createElement('button'), wbs = c.flats.filter(f => f.wbsNeeded).length, one = c.flats.length === 1, on = c.places.some(g => view.picked.includes(g.key));
  b.type = 'button'; b.className = 'pin' + (one ? '' : ' many') + (wbs === c.flats.length ? ' wbs' : '') + (c.approx ? ' approx' : ''); if (one) b.append(dots(c.flats[0].rooms)); const t = document.createElement('span'); t.textContent = view.label(c.flats); b.append(t);
  if (wbs) { const i = document.createElement('i'); i.textContent = wbs === c.flats.length ? 'WBS' : wbs + ' WBS'; t.append(i); }
  b.setAttribute('aria-label', view.describe(c, wbs)); b.setAttribute('aria-pressed', String(on));
  b.addEventListener('click', e => {
    e.stopPropagation();
    // Several places under one pin: come closer first, and list the flats once that no longer separates them.
    if (c.places.length > 1 && map.zoom() < 16) map.fit(bounds(c.places, null, .0004)); else wanted.pick(c.places.map(g => g.key));
  });
  return b;
}
function bounds(gs, circle, pad = .01) {
  const pts = gs.map(g => g.at); if (circle) pts.push(circle.at); if (!pts.length) pts.push(BERLIN);
  const a = pts.map(p => p[0]), o = pts.map(p => p[1]);
  return [[Math.min(...a) - pad, Math.min(...o) - pad * 1.5], [Math.max(...a) + pad, Math.max(...o) + pad * 1.5]];
}

async function osm(el) {
  if (!window.L) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet.css'; document.head.append(css);
    await script('vendor/leaflet.js');
  }
  const L = window.L, m = L.map(el, { zoomControl: false }).setView(BERLIN, 11), layer = L.layerGroup().addTo(m);
  L.control.zoom({ position: 'topright' }).addTo(m);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' }).addTo(m);
  return {
    kind: 'osm',
    draw(gs, view) {
      layer.clearLayers();
      if (view.circle) L.circle(view.circle.at, { radius: view.circle.km * 1000, color: '#0176d3', weight: 2, dashArray: '7 6', fillOpacity: .06, interactive: false }).addTo(layer);
      for (const g of gs) {
        const box = document.createElement('div'); box.append(pinButton(g, view));
        L.marker(g.at, { icon: L.divIcon({ className: 'pw', html: box, iconSize: [0, 0] }), keyboard: false, zIndexOffset: g.alone ? 1000 : 0 }).addTo(layer);
      }
    },
    fit: b => m.fitBounds(b, { padding: [24, 24], maxZoom: 17, animate: false }), zoom: () => m.getZoom(), onZoom: f => m.on('zoomend', f), resize: () => m.invalidateSize(false),
  };
}

let googleFailed = () => {};
window.gm_authFailure = () => googleFailed();
async function google(el, key, lang) {
  if (!window.google?.maps) await Promise.race([
    new Promise((yes, no) => { window.mapsReady = yes; script(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=${lang}&region=DE&loading=async&callback=mapsReady`).catch(no); }),
    new Promise((_, no) => setTimeout(() => no(new Error('Google Maps is too slow')), 10000)),
  ]);
  const G = window.google.maps, m = new G.Map(el, { center: { lat: BERLIN[0], lng: BERLIN[1] }, zoom: 11, streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false });
  class Pin extends G.OverlayView {
    constructor(g, b) { super(); this.g = g; this.b = b; this.setMap(m); }
    onAdd() { G.OverlayView.preventMapHitsFrom(this.b); this.getPanes().overlayMouseTarget.append(this.b); }
    draw() { const p = this.getProjection().fromLatLngToDivPixel(new G.LatLng(...this.g.at)); this.b.style.left = p.x + 'px'; this.b.style.top = p.y + 'px'; }
    onRemove() { this.b.remove(); }
  }
  let shown = [];
  return {
    kind: 'google',
    draw(gs, view) {
      shown.forEach(x => x.setMap(null));
      shown = gs.map(g => new Pin(g, pinButton(g, view)));
      if (view.circle) shown.push(new G.Circle({ map: m, center: { lat: view.circle.at[0], lng: view.circle.at[1] }, radius: view.circle.km * 1000, strokeColor: '#0176d3', strokeWeight: 2, fillColor: '#0176d3', fillOpacity: .06, clickable: false }));
    },
    fit: ([a, b]) => m.fitBounds({ south: a[0], west: a[1], north: b[0], east: b[1] }, 24), zoom: () => m.getZoom(), onZoom: f => m.addListener('idle', f), resize() {},
  };
}

async function start(opts) {
  const fresh = () => { const el = document.createElement('div'); host.replaceChildren(el); return el; };
  if (opts.key && await opts.claim()) {
    try {
      // Google reports a wrong key or a used-up quota only after the map is shown.
      googleFailed = async () => { googleFailed = () => {}; use(await osm(fresh())); render(true); };
      return await google(fresh(), opts.key, opts.lang);
    } catch { /* fall through to OpenStreetMap */ }
  }
  return osm(fresh());
}
function render(fit) {
  if (!map || !wanted) return;
  const gs = groups(wanted.flats);
  map.resize(); if (fit) map.fit(bounds(gs, wanted.circle));
  drawnAt = map.zoom(); map.draw(clusters(gs, drawnAt, wanted.picked), wanted);
}
/** Pins are grouped again whenever the zoom level changes. */
function use(m) { map = m; m.onZoom(() => { if (map === m && m.zoom() !== drawnAt) render(false); }); }
/** Forgets the map, so that the next one can come from the other provider. */
export function resetMap() { map = starting = null; host?.remove(); host = null; googleFailed = () => {}; }
/** view = { flats, circle, picked: [place keys], label, describe, pick }, opts = { key, claim, lang } */
export async function showMap(place, view, opts, fit) {
  const first = !host; if (first) { host = document.createElement('div'); }
  place.append(host); wanted = view;
  starting ??= start(opts).then(m => { if (!map) use(m); });
  await starting;
  if (place.isConnected && wanted === view) render(fit || first);
  return map.kind;
}
