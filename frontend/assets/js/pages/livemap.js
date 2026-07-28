// Live Map (SRS FR-GPS*). Renders active vehicles on an OpenStreetMap base
// layer (Leaflet, vendored locally — no API key) and updates marker positions
// in real time from the `transport:vehicle` Socket.io channel.
import { api } from '../api.js';
import { h, clear, icons, toast, fmtDateTime } from '../ui.js';

const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIB = '&copy; OpenStreetMap contributors';
const DEFAULT_CENTER = [17.447, 78.391]; // Hyderabad (matches seeded routes)

export function liveMapPage(container, ctx) {
  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, 'Live Map'), h('div', { class: 'sub' }, 'Real-time vehicle locations and onboard counts (OpenStreetMap)')]),
    h('div', { class: 'flex gap-8' }, [h('button', { class: 'btn btn-sm', id: 'lm-refresh' }, [h('i', { 'data-lucide': 'refresh-cw' }), 'Refresh'])]),
  ]));

  if (!window.L) {
    container.appendChild(h('div', { class: 'center-pad card' }, 'Map library failed to load. Check that /public/assets/vendor/leaflet is present.'));
    return;
  }

  const mapEl = h('div', { class: 'live-map', id: 'live-map' });
  const panel = h('div', { class: 'live-map-panel card' }, [h('div', { class: 'center-pad' }, 'Loading vehicles…')]);
  container.appendChild(h('div', { class: 'live-map-grid' }, [mapEl, panel]));
  icons();

  const map = window.L.map(mapEl, { zoomControl: true }).setView(DEFAULT_CENTER, 12);
  window.L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIB }).addTo(map);
  // Leaflet needs a size recalculation once the container is laid out.
  setTimeout(() => map.invalidateSize(), 120);

  const markers = new Map(); // key -> L.marker
  const latest = new Map();  // key -> position payload

  function keyOf(p) { return `${p.routeCode || '_'}::${p.vehicleCode || '_'}`; }

  function busIcon(p) {
    const load = p.onboard != null ? `<span class="lm-count">${p.onboard}</span>` : '';
    return window.L.divIcon({
      className: 'lm-bus-icon',
      html: `<div class="lm-bus"><i data-lucide="bus"></i><span class="lm-route">${p.routeNumber || p.routeCode || '?'}</span>${load}</div>`,
      iconSize: [64, 30],
      iconAnchor: [32, 30],
    });
  }

  function upsert(p) {
    if (p.lat == null || p.lng == null) return;
    const key = keyOf(p);
    latest.set(key, { ...(latest.get(key) || {}), ...p });
    const merged = latest.get(key);
    const pos = [merged.lat, merged.lng];
    let m = markers.get(key);
    if (m) {
      m.setLatLng(pos);
      m.setIcon(busIcon(merged));
    } else {
      m = window.L.marker(pos, { icon: busIcon(merged) }).addTo(map);
      markers.set(key, m);
    }
    m.bindPopup(popupHtml(merged));
    icons();
  }

  function popupHtml(p) {
    return `<div class="lm-popup"><strong>Route ${p.routeNumber || p.routeCode || '—'}</strong><br/>
      ${p.vehicleNumber ? 'Bus ' + p.vehicleNumber + '<br/>' : ''}
      Onboard: ${p.onboard != null ? p.onboard : '—'}<br/>
      Speed: ${p.speed != null ? Math.round(p.speed) + ' km/h' : '—'}<br/>
      <span style="color:#666">Updated ${p.recordedAt ? fmtDateTime(p.recordedAt) : 'now'}</span></div>`;
  }

  function renderPanel() {
    clear(panel);
    panel.appendChild(h('div', { class: 'modal-header', style: 'padding:2px 2px 10px' }, [h('h3', {}, [h('i', { 'data-lucide': 'bus', style: 'vertical-align:-3px;margin-right:6px' }), `Active vehicles (${latest.size})`])]));
    if (!latest.size) {
      panel.appendChild(h('div', { class: 'center-pad' }, 'No active vehicles in the last 15 minutes. Positions appear here while a scanner device is running on a route.'));
      icons();
      return;
    }
    for (const [key, p] of latest) {
      panel.appendChild(h('div', { class: 'lm-veh', onClick: () => { const m = markers.get(key); if (m) { map.setView(m.getLatLng(), 14); m.openPopup(); } } }, [
        h('div', { class: 'lm-veh-badge' }, p.routeNumber || p.routeCode || '?'),
        h('div', { style: 'flex:1;min-width:0' }, [
          h('div', { style: 'font-weight:600' }, p.vehicleNumber || ('Route ' + (p.routeCode || ''))),
          h('div', { class: 'muted', style: 'font-size:12px' }, `Onboard ${p.onboard != null ? p.onboard : '—'} · ${p.recordedAt ? fmtDateTime(p.recordedAt) : ''}`),
        ]),
        h('i', { 'data-lucide': 'chevron-right' }),
      ]));
    }
    icons();
  }

  async function load() {
    try {
      const res = await api.get('/transport/vehicles/live');
      const rows = res.data || [];
      for (const p of rows) upsert(p);
      renderPanel();
      const pts = rows.filter((r) => r.lat != null && r.lng != null).map((r) => [r.lat, r.lng]);
      if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
    } catch (e) {
      clear(panel); panel.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    }
  }

  container.querySelector('#lm-refresh').addEventListener('click', () => { load(); toast('info', 'Refreshed'); });

  // ---- realtime ----
  const socket = ctx.socket;
  const onVehicle = (p) => { upsert(p); renderPanel(); };
  if (socket) socket.on('transport:vehicle', onVehicle);

  load();

  return function cleanup() {
    if (socket) socket.off('transport:vehicle', onVehicle);
    try { map.remove(); } catch (_) {}
  };
}
