// The knowledge graph: five columns of cards, linked by branches. Only the path being discussed is lit.
import { calm, num } from '/static/js/common.js';

const COLS = [['waste', 'Déchet'], ['treatment', 'Traitement'], ['material', 'Matière'], ['soil', 'Sol'], ['plot', 'Parcelle']];
const ORDER = ['study:zarzis', 'treatment:composting', 'treatment:pyrolysis', 'treatment:shredding',
  'material:zarzis_multi_compost', 'material:composted_fitoura', 'material:almond_shell_biochar', 'material:palm_mulch',
  'soil:loamy', 'soil:sandy', 'soil:saline'];
export const SOIL = { 'soil:sandy': ['#f0d9a6', '#dcb66c', '#c0913f'], 'soil:loamy': ['#b08058', '#8d5f40', '#68432d'], 'soil:saline': ['#f0f3f1', '#cfdadb', '#a3b7bd'] };
const FONT = '"Bricolage Grotesque", "Segoe UI", sans-serif';
const INK = '#1d3b36', SOFT = '#4b6660', MOSS = '#3f7a4a', LAKE = '#2b7d9c', EMBER = '#b5402f';
const CH = 48;
const colOf = n => n.type === 'study' || n.type === 'rule' ? 1 : COLS.findIndex(c => c[0] === n.type);
const idOf = e => e.id || e;
const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

const icons = {
  waste(c) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2, r = 9.5 + 1.3 * Math.sin(t * 5 + 1) + Math.cos(t * 3); c.lineTo(r * Math.cos(t), r * Math.sin(t)); }
    c.fillStyle = '#a97a45'; c.fill(); c.fillStyle = '#6d4a25';
    for (const [x, y, r] of [[-3, -2, 1.9], [3.5, -3, 1.4], [2, 4, 2]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  },
  treatment(c, n, on) {                 // "dawra": the turn
    if (on && !calm) c.rotate(performance.now() / 700);
    c.strokeStyle = c.fillStyle = LAKE; c.lineWidth = 3;
    for (const s of [0, Math.PI]) {
      c.beginPath(); c.arc(0, 0, 8.5, s + .4, s + 2.4); c.stroke();
      c.save(); c.rotate(s + 2.4); c.beginPath(); c.moveTo(4, -1); c.lineTo(13, -1); c.lineTo(8.5, 5.5); c.fill(); c.restore();
    }
  },
  material(c, n) {
    c.rotate(-.5); c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(0, -13, 12, 0); c.quadraticCurveTo(0, 13, -12, 0);
    c.strokeStyle = MOSS; c.lineWidth = 1.5;
    if (n.sub === '0 t') { c.setLineDash([3, 2.5]); c.stroke(); c.setLineDash([]); } else { c.fillStyle = '#86bd5f'; c.fill(); }
    c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke();
  },
  soil(c, n) {
    c.beginPath(); c.arc(0, 0, 11, 0, 7); c.clip();
    SOIL[n.id].forEach((col, i) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(-12, 12);
      for (let x = -12; x <= 12; x += 3) c.lineTo(x, -12 + i * 8 + 1.4 * Math.sin(x / 3 + i * 2));
      c.lineTo(12, 12); c.fill();
    });
  },
  plot(c, n) {
    c.strokeStyle = MOSS; c.lineWidth = 2; c.beginPath(); c.moveTo(2, -9); c.quadraticCurveTo(3, -13, 8, -13); c.stroke();
    c.rotate(.25); c.beginPath(); c.ellipse(0, 1, 8.5, 11, 0, 0, 7);
    c.fillStyle = n.status === 'covered' ? MOSS : n.risk >= 75 ? EMBER : '#dd9630'; c.fill();
    if (n.status === 'partial') { c.strokeStyle = '#86bd5f'; c.lineWidth = 3; c.stroke(); }
    c.fillStyle = 'rgb(255 255 255 / .45)'; c.beginPath(); c.ellipse(-3, -3, 1.6, 3.5, .4, 0, 7); c.fill();
  },
  study(c) {
    c.fillStyle = INK; c.beginPath(); c.roundRect(-8, -10, 16, 20, 2); c.fill();
    c.fillStyle = '#fff'; for (const [y, w] of [[-6, 10], [-2, 10], [2, 10], [6, 6]]) c.fillRect(-5, y, w, 1.6);
  },
  rule(c) {
    c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(11.5 * Math.cos(Math.PI / 8 + i * Math.PI / 4), 11.5 * Math.sin(Math.PI / 8 + i * Math.PI / 4));
    c.fillStyle = EMBER; c.fill(); c.fillStyle = '#fff'; c.fillRect(-6.5, -1.8, 13, 3.6);
  },
};

export function createGraph(node, { onNode }) {
  const nodes = new Map();
  let links = [], paths = { main: new Set(), other: new Set() }, litAt = 0, hover = null, W = 800, H = 400, CW = 170;
  const anyLit = () => paths.main.size > 0;
  // A link is lit only when both ends belong to the same path
  const litLink = l => ['main', 'other'].find(k => paths[k].has(l.source.id) && paths[k].has(l.target.id));

  const G = ForceGraph()(node)
    .backgroundColor('rgba(0,0,0,0)').autoPauseRedraw(false)
    .enableZoomInteraction(false).enablePanInteraction(false)
    .nodeLabel(() => '').linkLabel(() => '').d3VelocityDecay(.32).cooldownTime(4000)
    .linkCanvasObject(drawLink).nodeCanvasObject(drawNode)
    .nodePointerAreaPaint((n, color, c) => { c.fillStyle = color; c.fillRect(n.x - CW / 2, n.y - CH / 2, CW, CH); })
    .onRenderFramePre(c => {
      c.font = `650 15px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = SOFT;
      COLS.forEach(([, t], i) => c.fillText(t, (i - 2) * W / 5, -H / 2 + 12));
    })
    .onRenderFramePost(drawGains)
    // the library picks its own zoom when nodes appear; our places are in screen pixels
    .onEngineTick(() => { if (G.zoom() !== 1) G.centerAt(0, 0).zoom(1); })
    .onNodeHover(n => { hover = n; })
    .onNodeClick(n => onNode?.(n, [n.id, ...links.flatMap(l => l.source.id === n.id ? [l.target.id] : l.target.id === n.id ? [l.source.id] : [])]))
    .onNodeDragEnd(n => { n.fx = n.fy = undefined; G.d3ReheatSimulation(); });
  G.d3Force('link').strength(0);
  G.d3Force('center', null);
  G.d3Force('charge').strength(-30).distanceMax(70);
  // Each node is pulled to its own place, so nothing can drift away.
  G.d3Force('pull', a => { for (const n of nodes.values()) { n.vx += (n.tx - n.x) * .22 * a; n.vy += (n.ty - n.y) * .22 * a; } });
  new ResizeObserver(() => { if (nodes.size) { place(); G.d3ReheatSimulation(); } }).observe(node);

  function place() {
    W = Math.max(node.clientWidth, 980); H = node.clientHeight; CW = Math.min(184, W / 5 - 56);
    G.width(W).height(H).centerAt(0, 0).zoom(1);
    const cols = [[], [], [], [], []];
    for (const n of nodes.values()) cols[colOf(n)].push(n);
    const target = new Map(links.map(l => [idOf(l.source), idOf(l.target)]));
    const soilOf = new Map(links.filter(l => l.rel === 'SOL_DE').map(l => [idOf(l.target), idOf(l.source)]));
    const rank = n => {
      if (n.type === 'waste') {
        const t = target.get(n.id) || '';
        return t.startsWith('rule') ? 90 : t.startsWith('material') ? 0 : 10 * ORDER.indexOf(t) + (n.added ? 1 : 0);
      }
      if (n.type === 'plot') return 100 * ORDER.indexOf(soilOf.get(n.id)) + +n.id.split(':')[1];
      const i = ORDER.indexOf(n.id); return i < 0 ? 99 : i;
    };
    const top = -H / 2 + 44, room = H - 54;
    cols.forEach((c, i) => {
      c.sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1));
      c.forEach((n, j) => { n.tx = (i - 2) * W / 5; n.ty = top + room * (j + .5) / c.length; });
    });
  }
  function curve(a, b) {
    const dir = b.x >= a.x ? 1 : -1, x0 = a.x + CW / 2 * dir, x1 = b.x - CW / 2 * dir, k = (x1 - x0) * .55;
    const lift = colOf(b) - colOf(a) > 1 ? 58 : 0;        // a ready batch passes above the treatment column
    return [x0, a.y, x0 + k, a.y - lift, x1 - k, b.y - lift, x1, b.y];
  }
  function at(p, t) {
    const u = 1 - t, f = i => u ** 3 * p[i] + 3 * u * u * t * p[i + 2] + 3 * u * t * t * p[i + 4] + t ** 3 * p[i + 6];
    return [f(0), f(1)];
  }
  function branch(c, p, upTo, w0, w1, color) {            // thick at the source, thin at the tip
    if (upTo <= 0) return;
    const one = [], two = [];
    for (let i = 0; i <= 20; i++) {
      const t = upTo * i / 20, m = at(p, t), q = at(p, Math.min(1, t + .01)), o = at(p, Math.max(0, t - .01));
      const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
      one.push([m[0] - dy / d * w, m[1] + dx / d * w]); two.unshift([m[0] + dy / d * w, m[1] - dx / d * w]);
    }
    c.beginPath(); for (const q of [...one, ...two]) c.lineTo(...q); c.closePath(); c.fillStyle = color; c.fill();
  }
  function drawLink(l, c) {
    const a = l.source, b = l.target; if (a.x === undefined || b.x === undefined) return;
    const now = performance.now(), p = curve(a, b), blocked = l.rel === 'BLOQUE_PAR', on = litLink(l);
    const grow = ease((now - Math.max(a.born, b.born)) / 900), end = blocked ? .55 : 1, w = l.uplift ? 2 + l.uplift * 12 : 3;
    branch(c, p, grow * end, w, w * .6, blocked ? '#dba49b' : anyLit() ? 'rgb(75 102 96 / .16)' : 'rgb(75 102 96 / .42)');
    if (on) {
      const go = calm ? 1 : ease((now - litAt - Math.min(colOf(a), colOf(b)) * 260) / 420);
      branch(c, p, go * end, w + 2.5, 3, blocked ? EMBER : on === 'other' ? LAKE : MOSS);
      if (!calm && go === 1 && !blocked && on === 'main') for (let i = 0; i < 2; i++) {
        const m = at(p, (now / 1500 + i / 2) % 1);
        c.beginPath(); c.arc(m[0], m[1], 4, 0, 7); c.fillStyle = '#f2c14e'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
      }
    }
    if (blocked && grow > .9) {                            // the branch is cut
      const m = at(p, .6); c.strokeStyle = EMBER; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(m[0], m[1] - 10); c.lineTo(m[0], m[1] + 10); c.stroke();
    }
  }
  function wrap(c, text, max) {
    const out = [''];
    for (const w of text.split(' ')) {
      const i = out.length - 1, t = (out[i] + ' ' + w).trim();
      if (c.measureText(t).width <= max || !out[i]) out[i] = t; else out.push(w);
    }
    if (out.length > 2) out[1] += '…';
    return out.slice(0, 2).map(l => { while (c.measureText(l).width > max && l.length > 2) l = l.slice(0, -2) + '…'; return l; });
  }
  function drawNode(n, c) {
    const s = ease((performance.now() - n.born) / 600); if (s <= 0) return;
    const on = paths.main.has(n.id) ? 'main' : paths.other.has(n.id) ? 'other' : '', dim = anyLit() && !on && n !== hover;
    c.save(); c.translate(n.x, n.y);
    const t = performance.now() - n.born;
    if (n.type === 'rule' && !calm && t > 700 && t < 1300) c.translate(Math.sin(t / 22) * 4 * (1300 - t) / 600, 0);
    c.scale(s, s); c.globalAlpha = s;
    c.shadowColor = 'rgb(29 59 54 / .22)'; c.shadowBlur = dim ? 0 : on ? 20 : 10; c.shadowOffsetY = dim ? 0 : 5;
    c.beginPath(); c.roundRect(-CW / 2, -CH / 2, CW, CH, [5, 15, 15, 15]);
    c.fillStyle = n.type === 'rule' ? '#fbeae6' : '#fff'; c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = on ? 2.5 : 1.5;
    const stopped = on && links.some(l => l.source.id === n.id && l.rel === 'BLOQUE_PAR');
    c.strokeStyle = n.type === 'rule' || stopped ? EMBER : on === 'main' ? MOSS : on === 'other' ? LAKE : n === hover ? INK : 'rgb(29 59 54 / .14)'; c.stroke();
    c.globalAlpha = s * (dim ? .5 : 1);
    c.save(); c.translate(-CW / 2 + 22, 0); icons[n.type](c, n, on === 'main'); c.restore();
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.fontStretch = 'semi-condensed'; c.font = `680 14.5px ${FONT}`;
    const title = n.type === 'plot' ? `${n.id.split(':')[1]} ${n.sub}` : n.label;
    const sub = n.type === 'plot' ? `Risque ${num(n.risk)}` : n.type === 'material' ? `${n.sub} en stock` : n.type === 'study' ? 'Étude publiée' : '';
    if (sub) for (let size = 14.5; size > 11.5 && c.measureText(title).width > CW - 46; size -= .5) c.font = `680 ${size}px ${FONT}`;
    const lines = sub ? [title] : wrap(c, title, CW - 46);
    c.fillStyle = INK;
    if (sub) {
      c.fillText(lines[0], -CW / 2 + 40, -8); c.font = `450 13px ${FONT}`; c.fillStyle = SOFT; c.fillText(sub, -CW / 2 + 40, 10);
    } else lines.forEach((x, i) => c.fillText(x, -CW / 2 + 40, (i - (lines.length - 1) / 2) * 16));
    c.restore();
  }
  function drawGains(c) {                                   // estimated gain, above everything else
    if (!anyLit() || (!calm && performance.now() - litAt < 1000)) return;
    c.font = `750 14px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const l of links) {
      const on = litLink(l); if (!l.uplift || !on) continue;
      const m = at(curve(l.source, l.target), .5), t = `+${num(l.uplift * 100)} %`, w = c.measureText(t).width + 14;
      c.beginPath(); c.roundRect(m[0] - w / 2, m[1] - 11, w, 22, 11); c.fillStyle = on === 'other' ? LAKE : MOSS; c.fill();
      c.fillStyle = '#fff'; c.fillText(t, m[0], m[1] + 1);
    }
  }
  return {
    update(state) {
      const alive = new Set(), fresh = [];
      for (const d of state.graph.nodes) {
        alive.add(d.id);
        if (nodes.has(d.id)) Object.assign(nodes.get(d.id), d);
        else { const n = { ...d, born: performance.now() }; nodes.set(d.id, n); fresh.push(n); }
      }
      for (const id of [...nodes.keys()]) if (!alive.has(id)) nodes.delete(id);
      links = state.graph.links.map(l => ({ ...l }));
      place();
      for (const n of fresh) { n.x = n.tx - W / 8; n.y = n.ty * .5; n.vx = n.vy = 0; n.born += colOf(n) * 90; }
      G.graphData({ nodes: [...nodes.values()], links });
    },
    light(main = [], other = []) { paths = { main: new Set(main), other: new Set(other) }; litAt = performance.now(); },
    debug: () => ({ nodes: [...nodes.values()], lit: links.filter(litLink).map(l => l.source.id + '>' + l.target.id), W, H }),
  };
}
