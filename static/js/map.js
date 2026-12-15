// The map of simulated plots. mode "risk" colours by risk only, mode "plan" adds coverage and deliveries.
import { C, riskColor, num, el } from '/static/js/common.js';

export function createMap(node, { mode, onPick }) {
  const map = L.map(node, { zoomControl: false, zoomSnap: .1, scrollWheelZoom: false });
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
  const flows = L.layerGroup().addTo(map), numbers = L.layerGroup().addTo(map), markers = new Map();
  let S, planKey = '';
  const fit = () => map.fitBounds(S.plots.map(p => [p.lat, p.lon]), { paddingTopLeft: [28, 56], paddingBottomRight: [28, 28], animate: false });

  function tooltip(id) {
    const p = S.plots.find(x => x.id === id);
    return el('div', {}, el('div', { textContent: `Parcelle ${p.id}, ${p.farmer}` }),
      el('div', { textContent: `${p.soil_label}, risque ${num(p.risk)} sur 100` }),
      mode === 'plan' ? el('div', { textContent: `${p.trees_covered} arbres couverts sur ${p.trees}` }) : null);
  }
  function drawFlows() {
    const key = JSON.stringify(S.plots.map(p => p.tonnes));
    if (key === planKey) return;
    planKey = key; flows.clearLayers();
    const a = [S.depot.lat, S.depot.lon];
    for (const p of S.plots) if (p.tonnes > 0) {
      const b = [p.lat, p.lon], pts = [];
      const mid = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * .14, (a[1] + b[1]) / 2 - (b[0] - a[0]) * .14];
      for (let t = 0; t <= 1.001; t += .05) pts.push([0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * mid[i] + t * t * b[i]));
      const line = L.polyline(pts, { color: C.moss, weight: 2 + p.tonnes * 1.2, opacity: .65, interactive: false, className: 'flow', smoothFactor: 0 }).addTo(flows);
      line.getElement()?.setAttribute('pathLength', '1'); line.bringToBack();
    }
  }
  new ResizeObserver(() => { map.invalidateSize(); if (S) fit(); }).observe(node);

  return {
    update(state, focus = []) {
      const first = !S; S = state;
      if (first) {
        fit();
        if (mode === 'plan') L.marker([S.depot.lat, S.depot.lon], { icon: L.divIcon({ className: 'depot', html: 'Dépôt', iconSize: [56, 22] }), interactive: false }).addTo(map);
        for (const p of S.plots) markers.set(p.id, L.circleMarker([p.lat, p.lon], { radius: 10 }).addTo(map)
          .on('click', () => onPick?.(p.id)).bindTooltip(() => tooltip(p.id)));
      }
      numbers.clearLayers();
      for (const p of S.plots) {
        const m = markers.get(p.id), on = focus.includes(p.id), part = mode === 'plan' && p.status === 'partial';
        m.setStyle({ fillOpacity: 1, fillColor: mode === 'plan' && p.status === 'covered' ? C.moss : riskColor(p),
          color: part ? C.moss : on ? C.ink : '#fff', weight: part ? 5 : on ? 4 : 2 });
        m.setRadius(on ? 14 : 10);
        if (on) {
          m.bringToFront();
          L.tooltip({ permanent: true, direction: 'top', offset: [0, -15], className: 'num' }).setLatLng([p.lat, p.lon]).setContent(String(p.id)).addTo(numbers);
        }
      }
      if (mode === 'plan') drawFlows();
    },
  };
}
