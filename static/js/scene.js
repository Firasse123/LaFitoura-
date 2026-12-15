// Home illustration: one olive tree, with or without protection. It is a drawing, not a simulation.
const rand = i => { const x = Math.sin(i * 91.7 + 47.3) * 24634.6345; return x - Math.floor(x); };
const GREENS = ['#6f8f5a', '#8aa577', '#56794a', '#a3b892', '#4d6d42'], DRY = ['#b79a5b', '#a5824a', '#c4ad74'];
const CX = 320, GY = 400;

function tree() {
  const wood = [], tips = []; let seed = 3;
  (function grow(x, y, angle, len, width, depth) {
    const x2 = x + Math.cos(angle) * len, y2 = y + Math.sin(angle) * len, bend = (rand(seed++) - .5) * len * .5;
    wood.push(`<path d="M${x} ${y}Q${(x + x2) / 2 + bend} ${(y + y2) / 2} ${x2} ${y2}" stroke-width="${width}"/>`);
    if (depth < 3) tips.push([x2, y2]);
    if (!depth) return;
    for (const side of [-1, 1]) grow(x2, y2, angle + side * (.34 + rand(seed++) * .34) + (-Math.PI / 2 - angle) * .12, len * (.74 + rand(seed++) * .12), width * .64, depth - 1);
  })(CX, GY + 4, -Math.PI / 2 - .08, 74, 34, 6);
  let leaves = '', olives = '';
  tips.forEach(([x, y], i) => {
    for (let j = 0; j < 7; j++) {
      const k = i * 7 + j, lx = x + (rand(k) - .5) * 54, ly = y + (rand(k + 999) - .5) * 44, keep = k % 4 === 0;
      leaves += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="9" ry="3.1" transform="rotate(${(rand(k + 555) * 180 - 90).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})" class="${keep ? 'leaf' : 'leaf falls'}" style="--g:${GREENS[k % 5]};--d:${DRY[k % 3]}"/>`;
    }
    if (i % 3 === 0) olives += `<ellipse cx="${(x + 6).toFixed(1)}" cy="${(y + 8).toFixed(1)}" rx="4.2" ry="5.6" fill="${i % 2 ? '#3a2a44' : '#5d6f2c'}"/>`;
  });
  return `<g class="sway"><g fill="none" stroke="#6b5744" stroke-linecap="round">${wood.join('')}</g>${leaves}<g class="wet">${olives}</g></g>
    <path d="M${CX - 34} ${GY + 8}Q${CX - 14} ${GY - 22} ${CX - 15} ${GY - 60}L${CX + 11} ${GY - 60}Q${CX + 16} ${GY - 18} ${CX + 42} ${GY + 8}Z" fill="#6b5744"/>`;
}
const row = (y, n, r, fill) => Array.from({ length: n }, (_, i) => {
  const x = (i + .5) * 640 / n + (rand(i + n) - .5) * 14;
  return `<path d="M${x} ${y}v-${r}" stroke="#6b5744" stroke-width="${r / 5}"/><ellipse cx="${x}" cy="${y - r * 1.35}" rx="${r}" ry="${r * .8}" fill="${fill}"/>`;
}).join('');
const roots = [[-150, 70], [-95, 104], [-35, 122], [40, 118], [100, 98], [155, 66]].map(([x, y]) =>
  `<path d="M${CX + x / 9} ${GY + 2}Q${CX + x * .3} ${GY + y * .75} ${CX + x} ${GY + y}"/>`).join('');

export function drawScene(box) {
  box.insertAdjacentHTML('afterbegin', `<style>
    .scene .leaf { fill: var(--g); } .scene.dry .leaf { fill: var(--d); } .scene.dry .falls, .scene.dry .wet, .scene:not(.dry) .arid { opacity: 0; }
  </style>
  <svg viewBox="0 0 640 560" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Un olivier, son sol et ses racines">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#9fcbd9"/><stop offset="1" stop-color="#f2ead2"/></linearGradient>
      <linearGradient id="hot" x2="0" y2="1"><stop stop-color="#e3a558"/><stop offset="1" stop-color="#f6e2b4"/></linearGradient>
    </defs>
    <rect x="-400" y="-300" width="1440" height="720" fill="url(#sky)"/><rect class="arid" x="-400" y="-300" width="1440" height="720" fill="url(#hot)"/>
    <circle cx="112" cy="112" r="38" fill="#fbe08a"/><circle class="arid" cx="112" cy="112" r="58" fill="#fff0ae"/>
    <path d="M-400 340Q-60 258 160 318T520 296T1040 330V420H-400Z" fill="#b9cdae"/><path class="arid" d="M-400 340Q-60 258 160 318T520 296T1040 330V420H-400Z" fill="#dcc48a"/>
    <path d="M-400 372Q80 326 330 362T1040 350V420H-400Z" fill="#9dba8c"/><path class="arid" d="M-400 372Q80 326 330 362T1040 350V420H-400Z" fill="#cfb176"/>
    ${row(368, 13, 9, '#7d9a6b')}${row(392, 8, 14, '#6c8b5b')}
    <rect x="-400" y="398" width="1440" height="300" fill="#8a6040"/><rect x="-400" y="470" width="1440" height="240" fill="#74502f"/><rect x="-400" y="530" width="1440" height="200" fill="#5f4026"/>
    <rect x="-400" y="394" width="1440" height="12" fill="#7ca05c"/><rect class="arid" x="-400" y="394" width="1440" height="12" fill="#c9a765"/>
    <ellipse class="wet" cx="${CX}" cy="494" rx="176" ry="48" fill="#3f97b5" opacity=".6"/>
    <g fill="none" stroke="#cda77c" stroke-width="5" stroke-linecap="round">${roots}</g>
    <path class="arid" d="M70 406l12 34-9 24 14 30M196 406l-8 26 13 22M452 406l11 30-13 26 8 28M560 406l-10 28 12 24" fill="none" stroke="#3f2815" stroke-width="4"/>
    ${tree()}
    <path class="wet" d="M${CX - 142} 406Q${CX - 76} 378 ${CX - 20} 392H${CX + 26}Q${CX + 86} 378 ${CX + 146} 406Q${CX} 424 ${CX - 142} 406Z" fill="#3d2a1b"/>
  </svg>`);
}
