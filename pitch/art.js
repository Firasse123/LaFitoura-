// Drawings: olive tree, grove, cycle, mini graph and the glowing roots. Illustrations only.
(() => {
const $ = id => document.getElementById(id);
const rand = i => { const x = Math.sin(i * 91.7 + 47.3) * 24634.6345; return x - Math.floor(x); };
window.CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// same growth rule as the tree of the app's home page
{
  const greens = ['#6f8f5a', '#8aa577', '#56794a', '#a3b892', '#4d6d42'], wood = [], tips = [];
  let seed = 3, leaves = '';
  (function grow(x, y, a, len, w, depth) {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, b = (rand(seed++) - .5) * len * .5;
    wood.push(`<path pathLength="1" style="--t:${6 - depth}" d="M${x} ${y}Q${(x + x2) / 2 + b} ${(y + y2) / 2} ${x2} ${y2}" stroke-width="${w}"/>`);
    if (depth < 3) tips.push([x2, y2]);
    if (depth) for (const s of [-1, 1]) grow(x2, y2, a + s * (.34 + rand(seed++) * .34) + (-Math.PI / 2 - a) * .12, len * (.74 + rand(seed++) * .12), w * .64, depth - 1);
  })(320, 412, -Math.PI / 2 - .08, 74, 32, 6);
  tips.forEach(([x, y], i) => {
    for (let j = 0; j < 5; j++) {
      const k = i * 7 + j, lx = x + (rand(k) - .5) * 54, ly = y + (rand(k + 999) - .5) * 44;
      leaves += `<g transform="rotate(${(rand(k + 555) * 180 - 90).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})"><ellipse class="leaf" style="--t:${rand(k + 77).toFixed(2)}" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="9" ry="3.1" fill="${greens[k % 5]}"/></g>`;
    }
    if (i % 3 === 0) leaves += `<ellipse class="leaf" style="--t:1.4" cx="${x + 6}" cy="${y + 8}" rx="4.6" ry="6" fill="${i % 2 ? '#3a2a44' : '#5d6f2c'}"/>`;
  });
  $('tree').innerHTML = `<g class="sway"><g class="wood" fill="none" stroke="#6b5744" stroke-linecap="round">${wood.join('')}</g>${leaves}</g>`;
}

// Fathi, an invented farmer: every olive sits inside the dashed outline of what it could be
{
  const olives = [[330, 150], [428, 196], [536, 158]], leaf = (x, y, r, f) => `<ellipse cx="${x}" cy="${y}" rx="46" ry="13" transform="rotate(${r} ${x} ${y})" fill="${f}"/>`;
  const strands = Array.from({ length: 70 }, (_, i) => { const x = (rand(i) - .5) * 2, y = 506 - rand(i + 60) * (1 - Math.abs(x)) * 62, X = 552 + x * 88; return `<ellipse cx="${X.toFixed(0)}" cy="${y.toFixed(0)}" rx="20" ry="2.8" transform="rotate(${((rand(i + 90) - .5) * 90).toFixed(0)} ${X.toFixed(0)} ${y.toFixed(0)})" fill="${['#4a3325', '#6b4a33', '#7d5c3f', '#3a2a1e'][i % 4]}"/>`; }).join('');
  const frond = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0H118" stroke="#8a6a2f" stroke-width="5" stroke-linecap="round"/>${Array.from({ length: 9 }, (_, k) => [-1, 1].map(d => `<path d="M${18 + k * 11} 0l20 ${d * (25 - k * 1.6)}" stroke="#a98a3d" stroke-width="5" stroke-linecap="round"/>`).join('')).join('')}</g>`;
  const heap = frond(328, 500, -24) + frond(336, 506, -4) + strands;
  $('fathi').innerHTML = `<defs><clipPath id="frame"><rect width="660" height="560" rx="28"/></clipPath><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#e9edc9"/><stop offset="1" stop-color="#f7e3b0"/></linearGradient></defs>
  <g clip-path="url(#frame)"><rect width="660" height="560" fill="url(#dusk)"/><circle cx="92" cy="96" r="44" fill="#f2c14e"/>
    <path d="M0 440Q180 396 360 430T660 418V560H0Z" fill="#d9b877"/><path d="M0 502Q240 470 660 506V560H0Z" fill="#c49a5a"/>
    <path d="M660 34C560 40 470 78 300 70" fill="none" stroke="#6b5744" stroke-width="15" stroke-linecap="round"/>
    ${leaf(300, 46, -24, '#6f8f5a')}${leaf(276, 88, 22, '#8aa577')}${leaf(384, 44, -32, '#56794a')}${leaf(478, 36, -24, '#8aa577')}${leaf(486, 106, 30, '#6f8f5a')}${leaf(592, 84, 24, '#56794a')}${leaf(374, 106, 34, '#a3b892')}
    ${olives.map(([x, y], k) => `<path d="M${x} ${y - 46}V${[70, 64, 50][k]}" stroke="#6b5744" stroke-width="4"/><ellipse class="could" style="--t:${k}" cx="${x}" cy="${y + 12}" rx="46" ry="60"/><ellipse cx="${x}" cy="${y}" rx="29" ry="39" fill="#65732a"/><ellipse cx="${x - 9}" cy="${y - 13}" rx="6" ry="11" fill="#a9bb52"/>`).join('')}
    <g transform="translate(172 560)"><path d="M-128 0C-128 -112 -74 -146 0 -146S128 -112 128 0Z" fill="#2c5a36"/><path d="M-34 -152L0 -98L34 -152Z" fill="#f6f1da"/><rect x="-25" y="-182" width="50" height="48" rx="20" fill="#b97a50"/>
      <ellipse cx="0" cy="-222" rx="53" ry="62" fill="#c98b5e"/><path d="M-50 -214C-46 -150 46 -150 50 -214C34 -190 -34 -190 -50 -214Z" fill="#5d4a3c"/><path d="M-27 -193Q0 -209 27 -193Q0 -182 -27 -193Z" fill="#43352b"/>
      <circle cx="-19" cy="-229" r="5" fill="#2b211a"/><circle cx="19" cy="-229" r="5" fill="#2b211a"/>
      <ellipse cx="0" cy="-254" rx="104" ry="21" fill="#e2b64f"/><path d="M-55 -257C-55 -322 55 -322 55 -257Z" fill="#edc565"/><path d="M-55 -268Q0 -254 55 -268V-256Q0 -243 -55 -256Z" fill="#b5402f"/></g>
    <g class="heap" data-s="2">${heap}<rect x="318" y="512" width="324" height="38" rx="19" fill="#1d2f22"/><text x="480" y="539" text-anchor="middle" fill="#fff">Palmes et posidonie</text></g></g>
  <g class="label" data-s="1"><rect x="322" y="296" width="304" height="46" rx="23" fill="#b5402f"/><text x="474" y="327" text-anchor="middle" fill="#fff">Le potentiel perdu</text></g>`;
}

// three local resources, one choice, one olive tree
{
  const src = [[120, '#a9bb52', 'Palmes', 'Gabès, Tozeur'], [350, '#2b7d9c', 'Posidonie', 'Djerba, Zarzis'], [580, '#b98a4a', 'Fitoura', 'déjà connue']];
  const lines = [...src.map(([x]) => `M${x} 178C${x} 250 350 220 350 296`), 'M350 432V536'];
  const dots = CALM ? '' : lines.map((d, i) => `<circle r="8" fill="#fff6d0"><animateMotion dur="3s" begin="${-i * .7}s" repeatCount="indefinite" path="${d}"/></circle>`).join('');
  $('cycle').innerHTML = lines.map(d => `<path class="ring" pathLength="1" d="${d}" fill="none" stroke="#7f8f35" stroke-width="9" stroke-linecap="round"/>`).join('') + dots
    + src.map(([x, c, n, p], i) => `<g class="node" style="--t:${i}"><circle cx="${x}" cy="150" r="34" fill="${c}" stroke="#18241a" stroke-width="8"/><text x="${x}" y="64" style="font-size:34px">${n}</text><text x="${x}" y="98" style="font-size:24px;font-weight:500">${p}</text></g>`).join('')
    + `<text class="big" x="350" y="372">LaFitoura</text><text x="350" y="414" style="font-weight:500">risque + type de sol</text>
    <g class="node" style="--t:4"><circle cx="350" cy="566" r="38" fill="#8fa33c" stroke="#18241a" stroke-width="8"/><text x="350" y="642" style="font-size:34px">L'olivier de Fathi</text></g>`;
}

// mini graph: the real chain of fitoura compost, which suits four soils
{
  const A = [40, 95], B = [112, 95], C = [176, 95], soils = [[244, 24], [252, 72], [252, 120], [244, 168]];
  const l = (a, b) => `<path d="M${a}L${b}" stroke="#a9b481" stroke-width="3"/>`, c = (p, r, f) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${f}"/>`;
  $('mini').innerHTML = l(A, B) + l(B, C) + soils.map(s => l(C, s)).join('') + c(A, 18, '#7f8f35') + c(B, 14, '#2b7d9c') + c(C, 18, '#b98a4a') + soils.map(s => c(s, 12, '#dd9630')).join('')
    + '<g font-size="20" font-weight="650" fill="#1d2f22"><text x="14" y="140">déchet</text><text x="104" y="62">matière</text><text x="216" y="188" text-anchor="end">sols</text></g>';
}

document.querySelector('.branches').innerHTML = [275, 625, 975, 1325].map((x, i) => `<path pathLength="1" data-s="${i + 1}" d="M50 305C${50 + x * .4} 305 ${x} 285 ${x} 385"/>`).join('');

// roots: grow once, then light runs along them; they brighten near the pointer
const COLORS = ['#f2c14e', '#a9bb52', '#b5402f', '#dd9630', '#e8e2c4', '#6f8f5a'];
window.Roots = class {
  constructor(cv) {
    this.cv = cv; cv.width = 1600; cv.height = 900; this.x = cv.getContext('2d'); this.mouse = [-999, -999]; this.roots = [];
    let seed = 1; const rnd = () => rand(seed++);
    const grow = (x, y, a, n, w, color, born, depth) => {
      const pts = [[x, y]];
      for (let i = 0; i < n; i++) {
        a += (rnd() - .5) * .5 + (Math.PI / 2 - a) * .035; x += Math.cos(a) * 15; y += Math.sin(a) * 15; pts.push([x, y]);
        if (depth && i > 3 && rnd() < .13) grow(x, y, a + (rnd() < .5 ? -1 : 1) * (.5 + rnd() * .6), Math.round((n - i) * .8), w * .55, color, born + i, depth - 1);
        if (y > 930 || x < -30 || x > 1630) break;
      }
      this.roots.push({ pts, w, color, born, off: rnd() * 90 });
    };
    cv.dataset.roots.split(';').map(p => p.split(',').map(Number)).forEach(([x, y], k, all) => {
      const n = Math.round(24 / all.length);
      for (let i = 0; i < n; i++) grow(x + (i - n / 2) * 4, y, Math.PI * (.06 + .88 * (i + .5) / n), 62, 7 - (i % 3) * 1.6, COLORS[(i + k) % COLORS.length], i % 4 * 2, 2);
    });
    cv.closest('.slide').addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(); this.mouse = [(e.clientX - r.left) * 1600 / r.width, (e.clientY - r.top) * 900 / r.height];
    });
  }
  start() {
    this.stop(); this.t0 = performance.now();
    const frame = t => { this.draw((t - this.t0) / 1000); if (!CALM) this.raf = requestAnimationFrame(frame); };
    this.raf = requestAnimationFrame(frame);
  }
  stop() { cancelAnimationFrame(this.raf); }
  draw(t) {
    const c = this.x, head = CALM ? 999 : Math.max(0, t - .5) * 38, done = head > 150;
    c.clearRect(0, 0, 1600, 900); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1;
    const line = (x, pts, a, b) => { x.beginPath(); x.moveTo(...pts[a]); for (let i = a + 1; i < b; i++) x.lineTo(...pts[i]); x.stroke(); };
    const base = (x, r, n) => {
      x.strokeStyle = r.color; x.globalAlpha = .1; x.lineWidth = r.w * 3.2; line(x, r.pts, 0, n);
      x.globalAlpha = .62; x.lineWidth = Math.max(1, r.w * .7); line(x, r.pts, 0, n);
    };
    const shown = r => Math.min(r.pts.length, Math.floor(head - r.born));
    if (done && !this.still) {   // fully grown: keep one picture instead of redrawing every root
      this.still = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 });
      const x = this.still.getContext('2d'); x.lineCap = x.lineJoin = 'round';
      for (const r of this.roots) if (r.pts.length > 1) base(x, r, r.pts.length);
    }
    if (done) c.drawImage(this.still, 0, 0);
    for (const r of this.roots) {
      const n = shown(r); if (n < 2) continue;
      if (!done) base(c, r, n);
      const p = Math.floor((t * 17 + r.off) % 110);
      if (p + 5 < n) { c.globalAlpha = .95; c.lineWidth = Math.max(1, r.w * .7); c.strokeStyle = '#fff6d0'; line(c, r.pts, p, p + 5); }
      if (this.mouse[0] < 0) continue;
      c.strokeStyle = r.color; c.globalAlpha = .9; c.lineWidth = r.w * 1.5;
      for (let i = 1; i < n; i += 3) if (Math.hypot(r.pts[i][0] - this.mouse[0], r.pts[i][1] - this.mouse[1]) < 120) line(c, r.pts, Math.max(0, i - 2), Math.min(n, i + 2));
    }
    c.globalAlpha = 1;
  }
};
})();
