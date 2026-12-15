// Two views of the same knowledge: the complete graph (rings) and the mini graph (columns of cards).
import { calm, num } from '/static/js/common.js';

const COLS = [['waste', 'Déchet'], ['treatment', 'Traitement'], ['material', 'Matière'], ['soil', 'Sol'], ['lot', 'Lot']];
export const SOIL = { 'soil:sandy': ['#f0d9a6', '#dcb66c', '#c0913f'], 'soil:loamy': ['#b08058', '#8d5f40', '#68432d'], 'soil:saline': ['#f0f3f1', '#cfdadb', '#8fa9b1'],
  'soil:clay': ['#d98f6a', '#bd6a48', '#94482d'], 'soil:limestone': ['#f1ead8', '#d8ccb0', '#a5977a'] };
const FONT = '"Bricolage Grotesque", "Segoe UI", sans-serif';
const INK = '#1d3b36', SOFT = '#4b6660', MOSS = '#3f7a4a', LAKE = '#2b7d9c', EMBER = '#b5402f';
const CH = 48;
const colOf = n => n.type === 'study' || n.type === 'rule' ? 1 : COLS.findIndex(c => c[0] === n.type);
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
    c.fillStyle = '#86bd5f'; c.fill();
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
  lot(c) {                              // a small field with its rows of trees
    c.fillStyle = '#e3c98f'; c.beginPath(); c.moveTo(-11, -7); c.lineTo(9, -10); c.lineTo(11, 8); c.lineTo(-9, 10); c.fill();
    c.fillStyle = MOSS; for (const [x, y] of [[-5, -3], [1, -4], [6, -5], [-4, 4], [2, 3], [7, 2]]) { c.beginPath(); c.arc(x, y, 2.1, 0, 7); c.fill(); }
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

/* ---------- choosing what to show ---------- */
const uniq = a => [...new Set(a)];
/** Everything on the way between some materials, their wastes and the given soils. */
function around(g, materials, soils, wastes) {
  const keep = new Set([...materials, ...soils]);
  const bring = g.links.filter(l => l.material && materials.includes('material:' + l.material) && (!wastes || wastes.includes(l.source)));
  for (const l of bring) { keep.add(l.source); keep.add(l.target); }
  return keep;
}
/** The whole path of a node in the complete graph. */
export function trace(g, ids) {
  const all = new Set();
  for (const id of ids) {
    const type = id.split(':')[0], near = (a, b) => g.links.filter(l => l[a] === id).map(l => l[b]);
    let set = new Set([id]);
    if (type === 'soil') set = around(g, near('target', 'source'), [id]);
    else if (type === 'material') set = around(g, [id], near('source', 'target'));
    else if (type === 'treatment') { const m = near('source', 'target'); set = around(g, m, g.links.filter(l => l.uplift && m.includes(l.source)).map(l => l.target)); }
    else if (type === 'waste') {
      const l = g.links.find(x => x.source === id);
      if (l?.material) { const m = 'material:' + l.material; set = around(g, [m], g.links.filter(x => x.uplift && x.source === m).map(x => x.target), [id]); }
      else if (l) set.add(l.target);
    } else for (const x of [...near('source', 'target'), ...near('target', 'source')]) set.add(x);
    for (const x of set) all.add(x);
  }
  return all;
}
function cut(g, keep) {
  return { nodes: g.nodes.filter(n => keep.has(n.id)),
    links: g.links.filter(l => keep.has(l.source) && keep.has(l.target) && (!l.material || keep.has('material:' + l.material))) };
}
/** Mini graph of some soils: their best materials, a few wastes for each, and the lots. */
export function forSoils(g, soils, best = 3) {
  const mats = uniq(soils.flatMap(s => g.links.filter(l => l.uplift && l.target === s).sort((a, b) => b.uplift - a.uplift).slice(0, best).map(l => l.source)));
  const added = new Set(g.nodes.filter(n => n.added).map(n => n.id));
  const wastes = mats.flatMap(m => g.links.filter(l => 'material:' + l.material === m).map(l => l.source).sort((a, b) => added.has(b) - added.has(a)).slice(0, 3));
  const keep = around(g, mats, soils, wastes);
  for (const l of g.links) { if (l.rel === 'SOL_DE' && soils.includes(l.source)) keep.add(l.target); if (l.rel === 'TESTE_PAR' && keep.has(l.source)) keep.add(l.target); }
  return cut(g, keep);
}
/** Mini graph of one waste, up to the lots it can help. */
export function forWaste(g, id) {
  const keep = trace(g, [id]);
  for (const l of g.links) if (l.rel === 'SOL_DE' && keep.has(l.source)) keep.add(l.target);
  return cut(g, keep);
}

/* ---------- shared drawing ---------- */
function at(p, t) {
  const u = 1 - t, f = i => u ** 3 * p[i] + 3 * u * u * t * p[i + 2] + 3 * u * t * t * p[i + 4] + t ** 3 * p[i + 6];
  return [f(0), f(1)];
}
function branch(c, p, upTo, w0, w1, color) {            // thick at the source, thin at the tip
  if (upTo <= 0) return;
  const one = [], two = [];
  for (let i = 0; i <= 16; i++) {
    const t = upTo * i / 16, m = at(p, t), q = at(p, Math.min(1, t + .01)), o = at(p, Math.max(0, t - .01));
    const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    one.push([m[0] - dy / d * w, m[1] + dx / d * w]); two.unshift([m[0] + dy / d * w, m[1] - dx / d * w]);
  }
  c.beginPath(); for (const q of [...one, ...two]) c.lineTo(...q); c.closePath(); c.fillStyle = color; c.fill();
}
function drops(c, p, n = 2) {
  for (let i = 0; i < n; i++) {
    const m = at(p, (performance.now() / 1700 + i / n) % 1);
    c.beginPath(); c.arc(m[0], m[1], 3.6, 0, 7); c.fillStyle = '#f2c14e'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
  }
}
function stop(c, p, t) {                                 // the branch is cut
  const m = at(p, t), q = at(p, t - .03), a = Math.atan2(m[1] - q[1], m[0] - q[0]) + Math.PI / 2;
  c.strokeStyle = EMBER; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath();
  c.moveTo(m[0] - Math.cos(a) * 9, m[1] - Math.sin(a) * 9); c.lineTo(m[0] + Math.cos(a) * 9, m[1] + Math.sin(a) * 9); c.stroke();
}
function pill(c, x, y, text) {
  c.font = `750 14px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(text).width + 14;
  c.beginPath(); c.roundRect(x - w / 2, y - 11, w, 22, 11); c.fillStyle = MOSS; c.fill(); c.fillStyle = '#fff'; c.fillText(text, x, y + 1);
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
/** Canvas, forces and data shared by the two views. Each node is pulled to its own place, so nothing drifts away. */
function stage(node, { place, hit, onNode, pre, post, drawNode, drawLink, from }) {
  const v = { nodes: new Map(), links: [], hover: null, W: 800, H: 400 };
  const G = ForceGraph()(node)
    .backgroundColor('rgba(0,0,0,0)').autoPauseRedraw(false)
    .enableZoomInteraction(false).enablePanInteraction(false)
    .nodeLabel(() => '').linkLabel(() => '').d3VelocityDecay(.32).cooldownTime(4000)
    .linkCanvasObject(drawLink).nodeCanvasObject(drawNode)
    .nodePointerAreaPaint((n, color, c) => { c.fillStyle = color; hit(n, c); })
    .onRenderFramePre(c => pre?.(c)).onRenderFramePost(c => post?.(c))
    // the library picks its own zoom when nodes appear; our places are in screen pixels
    .onEngineTick(() => { if (G.zoom() !== 1) G.centerAt(0, 0).zoom(1); })
    .onNodeHover(n => { v.hover = n; })
    .onNodeClick(n => onNode?.(n))
    .onNodeDragEnd(n => { n.fx = n.fy = undefined; G.d3ReheatSimulation(); });
  G.d3Force('link').strength(0); G.d3Force('center', null); G.d3Force('charge').strength(-20).distanceMax(60);
  G.d3Force('pull', a => { for (const n of v.nodes.values()) { n.vx += (n.tx - n.x) * .22 * a; n.vy += (n.ty - n.y) * .22 * a; } });
  const fit = () => { place(v, node); G.width(v.W).height(v.H).centerAt(0, 0).zoom(1); };
  new ResizeObserver(() => { if (v.nodes.size) { fit(); G.d3ReheatSimulation(); } }).observe(node);
  v.set = g => {
    const alive = new Set(), fresh = [];
    for (const d of g.nodes) {
      alive.add(d.id);
      if (v.nodes.has(d.id)) Object.assign(v.nodes.get(d.id), d);
      else { const n = { ...d, born: performance.now() }; v.nodes.set(d.id, n); fresh.push(n); }
    }
    for (const id of [...v.nodes.keys()]) if (!alive.has(id)) v.nodes.delete(id);
    v.raw = g.links; v.links = g.links.map(l => ({ ...l }));
    fit();
    for (const n of fresh) { [n.x, n.y] = from(n, v); n.vx = n.vy = 0; n.born += colOf(n) * 90; }
    G.graphData({ nodes: [...v.nodes.values()], links: v.links });
  };
  v.away = () => [...v.nodes.values()].filter(n => Math.hypot(n.x - n.tx, n.y - n.ty) > 30).map(n => n.id);
  return v;
}

/* ---------- mini graph: columns of cards ---------- */
export function createMini(node, { onNode } = {}) {
  let CW = 170, litAt = 0;
  const curve = (a, b) => {
    const dir = b.x >= a.x ? 1 : -1, x0 = a.x + CW / 2 * dir, x1 = b.x - CW / 2 * dir, k = (x1 - x0) * .55;
    const lift = colOf(b) - colOf(a) > 1 ? 58 : 0;        // a ready batch passes above the treatment column
    return [x0, a.y, x0 + k, a.y - lift, x1 - k, b.y - lift, x1, b.y];
  };
  const v = stage(node, {
    onNode, hit: (n, c) => c.fillRect(n.x - CW / 2, n.y - CH / 2, CW, CH), from: n => [n.tx, n.ty],
    place(w, box) {
      const cols = [[], [], [], [], []];
      for (const n of w.nodes.values()) cols[colOf(n)].push(n);
      const soils = Object.keys(SOIL), score = new Map();
      const mean = (n, pick) => { const l = pick(n).map(x => score.get(x)).filter(x => x !== undefined); return l.length ? l.reduce((a, b) => a + b) / l.length : 99; };
      const sort = (i, f) => { cols[i].sort((a, b) => f(a) - f(b) || (a.id < b.id ? -1 : 1)); cols[i].forEach((n, j) => score.set(n.id, (j + .5) / cols[i].length)); };
      const to = n => w.raw.filter(l => l.source === n.id).map(l => l.material ? 'material:' + l.material : l.target);
      const by = n => w.raw.filter(l => l.target === n.id).map(l => l.source);
      sort(3, n => soils.indexOf(n.id));
      sort(2, n => n.id === 'material:zarzis_multi_compost' ? -1 : mean(n, to)); sort(1, n => n.type === 'study' ? -1 : mean(n, to)); sort(0, n => mean(n, to)); sort(4, n => mean(n, by));
      w.W = Math.max(box.clientWidth, 980); CW = Math.min(184, w.W / 5 - 56);
      w.H = Math.max(230, Math.max(...cols.map(c => c.length)) * 58 + 64); box.style.height = w.H + 'px';
      const top = -w.H / 2 + 48, room = w.H - 60;
      cols.forEach((c, i) => c.forEach((n, j) => { n.tx = (i - 2) * w.W / 5; n.ty = top + room * (j + .5) / c.length; }));
    },
    pre(c) {
      c.font = `650 15px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = SOFT;
      COLS.forEach(([, t], i) => c.fillText(t, (i - 2) * v.W / 5, -v.H / 2 + 14));
    },
    post(c) {
      if (!calm && performance.now() - litAt < 1100) return;
      const gains = v.links.filter(l => l.uplift);
      if (gains.length <= 6) for (const l of gains) pill(c, ...at(curve(l.source, l.target), .5), `+${num(l.uplift * 100)} %`);
    },
    drawLink(l, c) {
      const a = l.source, b = l.target; if (a.x === undefined || b.x === undefined) return;
      const p = curve(a, b), blocked = l.rel === 'BLOQUE_PAR', w = l.uplift ? 2 + l.uplift * 14 : 3.5;
      const dim = v.hover && v.hover !== a && v.hover !== b;
      const go = calm ? 1 : ease((performance.now() - litAt - Math.min(colOf(a), colOf(b)) * 220) / 420);
      branch(c, p, go * (blocked ? .55 : 1), w + 1.5, 2.6, blocked ? EMBER : dim ? 'rgb(63 122 74 / .25)' : l.rel === 'TESTE_PAR' ? '#9db0aa' : MOSS);
      if (blocked && go > .9) stop(c, p, .6);
      else if (!calm && go === 1 && !dim && l.rel !== 'TESTE_PAR') drops(c, p, 1);
    },
    drawNode(n, c) {
      const age = performance.now() - n.born, s = ease(age / 600); if (s <= 0) return;
      const bad = n.type === 'rule' || n.blocked, on = n === v.hover;
      c.save(); c.translate(n.x, n.y);
      if (n.type === 'rule' && !calm && age > 700 && age < 1300) c.translate(Math.sin(age / 22) * 4 * (1300 - age) / 600, 0);
      c.scale(s, s); c.globalAlpha = s;
      c.shadowColor = 'rgb(29 59 54 / .22)'; c.shadowBlur = 12; c.shadowOffsetY = 5;
      c.beginPath(); c.roundRect(-CW / 2, -CH / 2, CW, CH, [5, 15, 15, 15]); c.fillStyle = n.type === 'rule' ? '#fbeae6' : '#fff'; c.fill();
      c.shadowColor = 'transparent'; c.lineWidth = on ? 2.5 : 1.6; c.strokeStyle = bad ? EMBER : on ? MOSS : 'rgb(29 59 54 / .2)'; c.stroke();
      c.save(); c.translate(-CW / 2 + 22, 0); icons[n.type](c, n, true); c.restore();
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.fontStretch = 'semi-condensed'; c.font = `680 14.5px ${FONT}`; c.fillStyle = INK;
      const sub = n.type === 'material' ? `${num(n.dose * 1000)} kg par arbre` : n.type === 'study' ? 'Étude publiée' : n.sub || '';
      if (sub) {
        for (let z = 14.5; z > 11.5 && c.measureText(n.label).width > CW - 46; z -= .5) c.font = `680 ${z}px ${FONT}`;
        c.fillText(n.label, -CW / 2 + 40, -8); c.font = `450 13px ${FONT}`; c.fillStyle = SOFT; c.fillText(sub, -CW / 2 + 40, 10);
      } else { const t = wrap(c, n.label, CW - 46); t.forEach((x, i) => c.fillText(x, -CW / 2 + 40, (i - (t.length - 1) / 2) * 16)); }
      c.restore();
    },
  });
  return { show(g) { litAt = performance.now(); v.set(g); }, debug: () => ({ n: v.nodes.size, links: v.links.length, away: v.away() }) };
}

/* ---------- complete graph: soils in the centre, then materials, treatments and wastes ---------- */
const SIZE = { soil: 29, material: 24, treatment: 21, waste: 17, rule: 19, study: 18 };
export function createFull(node, { onNode } = {}) {
  let lit = new Set(), litAt = 0, data = null;
  const curve = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, ra = SIZE[a.type], rb = SIZE[b.type];
    const x0 = a.x + ux * ra, y0 = a.y + uy * ra, x1 = b.x - ux * rb, y1 = b.y - uy * rb, pull = .86;
    return [x0, y0, (x0 * 2 + x1) / 3 * pull, (y0 * 2 + y1) / 3 * pull, (x0 + x1 * 2) / 3 * pull, (y0 + y1 * 2) / 3 * pull, x1, y1];
  };
  const shown = () => v.hover && !lit.size ? trace(data, [v.hover.id]) : lit;
  let now = new Set();
  function name(n, c) {
    const s = ease((performance.now() - n.born) / 600), r = SIZE[n.type]; if (s <= 0) return;
    c.save(); c.translate(n.x, n.y); c.globalAlpha = now.size && !now.has(n.id) ? .28 : s;
    const big = n.type === 'soil' || n.type === 'material';
    c.textAlign = 'center'; c.textBaseline = 'top'; c.fontStretch = 'semi-condensed'; c.font = `${big ? 720 : 600} ${big ? 14.5 : 13.5}px ${FONT}`; c.lineJoin = 'round';
    const lines = wrap(c, n.label, 122), y0 = n.up ? -r - 3 - lines.length * 15 : r + 5;   // names at the top sit above their node
    lines.forEach((t, i) => { c.lineWidth = 4; c.strokeStyle = '#f7f3e8'; c.strokeText(t, 0, y0 + i * 15); c.fillStyle = INK; c.fillText(t, 0, y0 + i * 15); });
    c.restore();
  }
  const v = stage(node, {
    onNode, hit: (n, c) => { c.beginPath(); c.arc(n.x, n.y, SIZE[n.type] + 5, 0, 7); c.fill(); }, from: n => [n.tx, n.ty],
    place(w, box) {
      w.W = Math.max(box.clientWidth, 1080); w.H = box.clientHeight;
      const all = [...w.nodes.values()], type = t => all.filter(n => n.type === t);
      const linkOf = new Map(w.raw.filter(l => l.source.startsWith('waste')).map(l => [l.source, l]));
      const mats = ['zarzis_multi_compost', 'composted_fitoura', 'composted_manure', 'plant_compost', 'almond_shell_biochar', 'wood_mulch', 'palm_mulch'];
      const key = n => { const l = linkOf.get(n.id); return l.material ? mats.indexOf(l.material) : 50 + l.target.length; };
      const wastes = type('waste').sort((a, b) => key(a) - key(b) || (linkOf.get(a.id).target < linkOf.get(b.id).target ? -1 : 1));
      const bad = wastes.filter(n => n.blocked).length, good = wastes.length - bad, step = 2 * Math.PI / wastes.length, start = step * (bad + 1) / 2;
      const put = (n, angle, rx, ry) => { n.a = angle; n.tx = Math.cos(angle) * w.W * rx; n.ty = Math.sin(angle) * (w.H / 2 - 48) * ry; n.up = n.type === 'waste' && n.ty < -w.H * .18; };
      wastes.forEach((n, i) => put(n, start + i * step, .445, .94));
      const mean = f => { const l = wastes.filter(n => f(linkOf.get(n.id))); return l.reduce((a, n) => a + n.a, 0) / l.length; };
      mats.forEach((m, i) => put(w.nodes.get('material:' + m), .5 * mean(l => l.material === m) + .5 * (start + step * (good - 1) * (i + .5) / 7), .235, .53));
      for (const n of [...type('treatment'), ...type('rule')]) put(n, mean(l => l.target === n.id) - (n.id === 'treatment:shredding' ? step / 2 : 0), .345, .78);
      for (const n of type('study')) put(n, w.nodes.get('material:zarzis_multi_compost').a - .22, .30, .5);
      const soils = ['sandy', 'limestone', 'clay', 'loamy', 'saline'];
      soils.forEach((s, i) => put(w.nodes.get('soil:' + s), -Math.PI / 2 + .3 + i * 2 * Math.PI / 5, .105, .27));
    },
    pre() { now = shown(); },
    post(c) { for (const on of [false, true]) for (const n of v.nodes.values()) if (now.has(n.id) === on) name(n, c); },   // names stay above every node
    drawLink(l, c) {
      const a = l.source, b = l.target; if (a.x === undefined || b.x === undefined) return;
      const p = curve(a, b), blocked = l.rel === 'BLOQUE_PAR', w = l.uplift ? 1.5 + l.uplift * 13 : 2.4;
      const on = now.size && now.has(a.id) && now.has(b.id) && (!l.material || now.has('material:' + l.material));
      const go = calm || !on || !lit.size ? 1 : ease((performance.now() - litAt - colOf(a) * 220) / 420), end = blocked ? .55 : 1;
      if (!on || go < 1) branch(c, p, end * ease((performance.now() - Math.max(a.born, b.born)) / 900), w, w * .6, blocked ? 'rgb(181 64 47 / ' + (now.size ? .2 : .55) + ')' : now.size ? 'rgb(75 102 96 / .10)' : 'rgb(75 102 96 / .32)');
      if (on) branch(c, p, go * end, w + 1.6, 2.4, blocked ? EMBER : MOSS);
      if (blocked && !(now.size && !on)) stop(c, p, .6); else if (on && !calm && go === 1 && lit.size) drops(c, p, 1);
    },
    drawNode(n, c) {
      const s = ease((performance.now() - n.born) / 600); if (s <= 0) return;
      const r = SIZE[n.type], on = now.has(n.id), dim = now.size && !on;
      c.save(); c.translate(n.x, n.y); c.scale(s, s); c.globalAlpha = dim ? .28 : 1;
      c.shadowColor = 'rgb(29 59 54 / .25)'; c.shadowBlur = dim ? 0 : on ? 18 : 9; c.shadowOffsetY = dim ? 0 : 4;
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = n.type === 'rule' ? '#fbeae6' : n.type === 'soil' ? SOIL[n.id][1] : '#fff'; c.fill(); c.shadowColor = 'transparent';
      c.lineWidth = on ? 3 : 1.6; c.strokeStyle = n.type === 'rule' || n.blocked ? EMBER : on ? MOSS : n.type === 'soil' ? '#fff' : 'rgb(29 59 54 / .22)'; c.stroke();
      c.save(); const z = r / (n.type === 'soil' ? 11.5 : 17); c.scale(z, z); icons[n.type](c, n, on && lit.size); c.restore();
      c.restore();
    },
  });
  return {
    show(g) { data = { ...g, nodes: g.nodes.filter(n => n.type !== 'lot'), links: g.links.filter(l => l.rel !== 'SOL_DE') }; v.set(data); },
    light(ids) { lit = ids.length ? trace(data, ids) : new Set(); litAt = performance.now(); return lit; },
    debug: () => ({ n: v.nodes.size, lit: [...lit], away: v.away() }),
  };
}
