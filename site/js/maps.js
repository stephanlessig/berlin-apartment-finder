// One map per visit: Google Maps while free loads are left, otherwise OpenStreetMap.
// The map object is created once and then reused, because Google counts every new map as a load.
import { groups } from './maps-groups.js';

const BERLIN = [52.515, 13.4];
let map = null, starting = null, host = null, wanted = null;

const script = src => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = no; document.head.append(s); });

function pinButton(g, view) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pin' + (g.flats.length > 1 ? ' many' : ''); b.textContent = view.label(g.flats);
  b.setAttribute('aria-label', view.describe(g)); b.setAttribute('aria-pressed', String(view.selected === g.plz));
  b.addEventListener('click', e => { e.stopPropagation(); wanted.pick(g.plz); });
  return b;
}
function bounds(gs, circle) {
  const pts = gs.map(g => g.at); if (circle) pts.push(circle.at); if (!pts.length) pts.push(BERLIN);
  const a = pts.map(p => p[0]), o = pts.map(p => p[1]);
  return [[Math.min(...a) - .01, Math.min(...o) - .015], [Math.max(...a) + .01, Math.max(...o) + .015]];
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
      if (view.circle) L.circle(view.circle.at, { radius: view.circle.km * 1000, color: '#1f3f94', weight: 2, dashArray: '7 6', fillOpacity: .06, interactive: false }).addTo(layer);
      for (const g of gs) {
        const box = document.createElement('div'); box.append(pinButton(g, view));
        L.marker(g.at, { icon: L.divIcon({ className: 'pw', html: box, iconSize: [0, 0] }), keyboard: false, zIndexOffset: view.selected === g.plz ? 1000 : 0 }).addTo(layer);
      }
    },
    fit: b => m.fitBounds(b, { padding: [24, 24], maxZoom: 14, animate: false }), resize: () => m.invalidateSize(false),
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
      if (view.circle) shown.push(new G.Circle({ map: m, center: { lat: view.circle.at[0], lng: view.circle.at[1] }, radius: view.circle.km * 1000, strokeColor: '#1f3f94', strokeWeight: 2, fillColor: '#1f3f94', fillOpacity: .06, clickable: false }));
    },
    fit: ([a, b]) => m.fitBounds({ south: a[0], west: a[1], north: b[0], east: b[1] }, 24), resize() {},
  };
}

async function start(opts) {
  const fresh = () => { const el = document.createElement('div'); host.replaceChildren(el); return el; };
  if (opts.key && await opts.claim()) {
    try {
      // Google reports a wrong key or a used-up quota only after the map is shown.
      googleFailed = async () => { googleFailed = () => {}; map = await osm(fresh()); render(true); };
      return await google(fresh(), opts.key, opts.lang);
    } catch { /* fall through to OpenStreetMap */ }
  }
  return osm(fresh());
}
function render(fit) {
  if (!map || !wanted) return;
  const gs = groups(wanted.flats);
  map.resize(); map.draw(gs, wanted);
  if (fit) map.fit(bounds(gs, wanted.circle));
}
/** view = { flats, circle, selected, label, describe, pick }, opts = { key, claim, lang } */
export async function showMap(place, view, opts, fit) {
  const first = !host; if (first) { host = document.createElement('div'); }
  place.append(host); wanted = view;
  starting ??= start(opts).then(m => { map ??= m; });
  await starting;
  if (place.isConnected && wanted === view) render(fit || first);
  return map.kind;
}
