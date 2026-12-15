// Offline demo. Values come from the engine (demo-data.js); the waste rules follow engine.py.
(() => {
const D = window.LAFITOURA, $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, text) => { const e = document.createElement(t); Object.assign(e, a); if (text !== undefined) e.textContent = text; return e; };
const sv = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const num = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const short = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const color = r => r >= 75 ? '#b5402f' : r >= 65 ? '#dd9630' : '#3f7a4a';
let dry = false, open = 'E', fit = [];
const lots = () => dry ? D.dry : D.normal;

// ---------- waste rules, same order as match_waste: a blocked name always wins ----------
const normalise = s => (s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[a-z0-9]+/g) || []).join(' ');
const has = (t, p) => ` ${t} `.includes(` ${p} `), harmless = new Set(D.harmless);
function match(name) {
  const t = normalise(name);
  for (const [f, names] of Object.entries(D.blocked)) if (names.some(n => has(t, n))) return f;
  for (const [f, names] of Object.entries(D.allowed)) {
    const hits = names.filter(n => has(t, n)); if (!hits.length) continue;
    let rest = ` ${t} `;
    for (const n of hits.sort((a, b) => b.length - a.length)) rest = rest.split(` ${n} `).join(' ');
    return rest.split(' ').filter(Boolean).every(w => harmless.has(w) || /^\d+$/.test(w)) ? f : 'unknown';
  }
  return 'unknown';
}
function judge(name, tonnes) {
  const fam = D.families[match(name)];
  if (!fam.allowed) return { ok: false, reason: fam.reason };
  const t = D.treatments[fam.treatment], m = D.materials[fam.material], out = Math.round(tonnes * t.yield * 100) / 100;
  return { ok: true, t, m, out, trees: Math.floor(out / m.dose + 1e-6) };
}
window.DEMO = { match, judge };

// ---------- lots, one column per region, from north to south ----------
const nodes = {}, svg = $('farm'), K = 1.28, defs = sv('defs');
// olive trees seen from above, like in the app: four drawn crowns, reused for every tree
for (let n = 0; n < 4; n++) {
  let seed = 7 + n * 101; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = sv('g', { id: 'crown' + n });
  const lobes = Array.from({ length: 7 }, (_, i) => [i / 7 * 6.283 + rnd() * .5, 1.7 + rnd() * .7, 1.7 + rnd() * .6]);
  for (const [a, d, r] of lobes) g.append(sv('circle', { cx: Math.cos(a) * d, cy: Math.sin(a) * d, r, fill: '#3c5230' }));
  for (let i = 0; i < 26; i++) {
    const [a, d, r] = lobes[i % 7], b = rnd() * 6.283, k = Math.sqrt(rnd()) * r * .9, x = Math.cos(a) * d + Math.cos(b) * k, y = Math.sin(a) * d + Math.sin(b) * k;
    g.append(sv('ellipse', { cx: x, cy: y, rx: .95, ry: .38, fill: ['#b3c39c', '#94aa7c', '#78935f', '#5f7d4a'][Math.max(0, Math.min(3, Math.floor(2 + (x + y) * .4)))], transform: `rotate(${Math.round(rnd() * 180)} ${x} ${y})` }));
  }
  defs.append(g);
}
svg.append(defs);
Object.entries(D.regions).forEach(([id, label], c) => {
  const x = 12 + c * 217, head = sv('text', { class: 'region', x: x + 102, y: 37 }); head.textContent = label; svg.append(head);
  D.normal.filter(l => l.region === id).forEach((l, r) => {
    const g = sv('g', { class: 'lot', tabindex: 0, role: 'button', transform: `translate(${x} ${56 + r * 212}) scale(${K})` }), mid = k => l.corners.reduce((s, c) => s + c[k], 0) / 4, cx = mid(0), cy = mid(1);
    const dots = l.trees.map(([x, y], i) => { const t = sv('g', { class: 'olive', transform: `translate(${x} ${y})` }); t.append(sv('circle', { r: 8.6 }), sv('use', { href: '#crown' + i % 4, transform: 'scale(1.2)' })); return t; }), tag = sv('text', { x: cx, y: cy + 5.2 }), [x1, y1, x2, y2] = l.road;
    g.append(sv('path', { class: 'ground', d: 'M' + l.corners.map(c => c.join(' ')).join('L') + 'Z' }), sv('line', { class: 'road', x1, y1, x2, y2 }), sv('line', { class: 'dash', x1, y1, x2, y2 }),
      ...dots, sv('rect', { class: 'tag', x: cx - 33, y: cy - 12, width: 66, height: 24, rx: 12 }), tag);
    const pick = () => { open = l.id; draw(); };
    g.addEventListener('click', pick);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(); } });
    nodes[l.id] = { g, dots, tag }; svg.append(g);
  });
});

function draw() {
  for (const l of lots()) {
    const n = nodes[l.id];
    n.g.setAttribute('class', `lot${l.id === open ? ' sel' : ''}${fit.includes(l.soil) ? ' fit' : ''}`);
    n.g.setAttribute('aria-label', `Lot ${l.id}, ${D.regions[l.region]}, ${l.soil_label}, risque ${num(l.risk)}`);
    n.g.firstChild.style.fill = color(l.risk);
    l.trees.forEach((t, i) => { n.dots[i].firstChild.style.fill = color(t[2]); });
    n.tag.textContent = `${l.id}  ${num(l.risk)}`;
  }
  const l = lots().find(l => l.id === open), score = el('div', { className: 'score' });
  score.style.setProperty('--c', color(l.risk).replace('#dd9630', '#9c6208'));   // darker amber for text
  score.append(el('b', {}, num(l.risk)), el('span', {}, 'de risque sur 100'), el('img', { src: `sat/lot-${l.id.toLowerCase()}.jpg`, alt: `Vue satellite près de ${D.regions[l.region]}` }));
  const kids = [el('h3', {}, `Lot ${l.id}, ${D.regions[l.region]}, ${l.soil_label.toLowerCase()}`), score];
  if (l.near.count) {
    const p = el('div', { className: 'pair' });
    for (const [k, t] of [['near', 'Près de la route'], ['far', 'Plus loin']]) { const s = el('span', {}, t); s.prepend(el('b', {}, num(l[k].risk))); p.append(s); }
    kids.push(p);
  }
  kids.push(el('p', {}, l.high ? `${l.high} arbres à protéger d'abord. Matière proposée\u00a0: ${l.advice.toLowerCase()}.` : 'Aucun arbre à 75 ou plus. Ce lot peut attendre.'));
  $('lot').replaceChildren(...kids);
  $('dry').setAttribute('aria-pressed', dry);
}

function test(raw) {
  const name = raw.trim(), tonnes = Math.min(100, Math.max(.1, Number($('tonnes').value) || 4)); if (!name) return;
  const r = judge(name, tonnes), v = $('verdict');
  fit = r.ok ? r.m.soils : []; v.className = r.ok ? 'ok' : 'no';
  v.replaceChildren(el('b', {}, r.ok ? `${name}\u00a0: accepté` : `${name}\u00a0: bloqué`));
  if (r.ok) v.append(el('p', {}, `${short(tonnes)} t brutes donnent environ ${short(r.out)} t dans environ ${r.t.months} mois, pour environ ${r.trees} arbres.`),
    el('p', { className: 'path' }, `${r.t.label} → ${r.m.label} → sols ${r.m.soils.map(s => D.soils[s].replace('Sol ', '')).join(', ')}`));
  else v.append(el('p', {}, r.reason), el('p', { className: 'path' }, '0 t envoyée aux arbres.'));
  if (!CALM) v.animate([{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
  draw();
}
$('waste').addEventListener('submit', e => { e.preventDefault(); test($('name').value); $('name').blur(); });
document.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { $('name').value = b.dataset.w; test(b.dataset.w); }));
$('dry').addEventListener('click', () => { dry = !dry; draw(); });
$('reset').addEventListener('click', () => {
  dry = false; open = 'E'; fit = []; $('name').value = ''; $('tonnes').value = 4; $('verdict').replaceChildren(); $('verdict').className = ''; draw();
});
draw();
})();
