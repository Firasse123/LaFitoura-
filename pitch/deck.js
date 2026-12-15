// Navigation: arrows or space reveal the next step, then the next page. #3 opens page 3.
(() => {
const $ = id => document.getElementById(id), slides = [...document.querySelectorAll('.slide')], N = slides.length;
const steps = s => Number(s.dataset.steps || 0), roots = new Map(), bus = 'BroadcastChannel' in window ? new BroadcastChannel('lafitoura-pitch') : null;
const presenter = new URLSearchParams(location.search).has('notes');
let cur = -1, step = 0;
const fromHash = () => Math.min(N - 1, Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1));

function fit() { $('stage').style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)}) translate(-50%, -50%)`; }

$('stem').innerHTML = '<line class="base" x1="30" x2="30" y1="0" y2="900"/><line class="grow" x1="30" x2="30" y1="0" y2="900"/>' + slides.map((_, i) => {
  const y = 900 * (i + .7) / N, right = i % 2, x = right ? 43 : 17;
  return `<ellipse class="lf" cx="${x}" cy="${y}" rx="13" ry="5" transform="rotate(${right ? -32 : 32} ${x} ${y})"/>`;
}).join('');

function show(i, s, send = true) {
  i = Math.min(N - 1, Math.max(0, i)); s = Math.min(steps(slides[i]), Math.max(0, s));
  if (i !== cur) {
    if (document.activeElement?.closest?.('.slide')) document.activeElement.blur();
    slides.forEach((e, k) => { e.classList.toggle('on', k === i); e.classList.toggle('past', k < i); e.inert = k !== i; });
    for (const [k, r] of roots) if (k !== i) r.stop();
    const cv = slides[i].querySelector('canvas');
    if (cv && !presenter) { if (!roots.has(i)) roots.set(i, new Roots(cv)); roots.get(i).start(); }
    if (!presenter) history.replaceState(null, '', `#${i + 1}`);
  }
  cur = i; step = s;
  const e = slides[i];
  e.querySelectorAll('[data-s]').forEach(n => n.classList.toggle('in', Number(n.dataset.s) <= s));
  e.classList.toggle('step1', s > 0);
  $('stem').style.setProperty('--p', (i + (steps(e) ? s / steps(e) : 1)) / N);
  $('stem').querySelectorAll('.lf').forEach((l, k) => l.classList.toggle('in', k < i || k === i && s === steps(e)));
  $('count').textContent = `${i + 1} / ${N}`;
  if (send) bus?.postMessage({ i, s, notes: presenter });
  if (presenter) notes();
}
const next = () => step < steps(slides[cur]) ? show(cur, step + 1) : cur < N - 1 && show(cur + 1, 0);
const prev = () => step > 0 ? show(cur, step - 1) : cur > 0 && show(cur - 1, steps(slides[cur - 1]));
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
const openNotes = () => window.open(`${location.pathname}?notes#${cur + 1}`, 'lafitoura-notes', 'width=760,height=640');

function overview() {
  const o = $('overview'); if (o.open) return o.close();
  o.replaceChildren(...slides.map((s, i) => {
    const b = document.createElement('button'), part = document.createElement('span'), title = document.createElement('b');
    part.textContent = `${i + 1}. ${s.dataset.part}`; title.textContent = s.dataset.title; b.append(part, title);
    if (i === cur) b.setAttribute('aria-current', 'page');
    b.onclick = () => { o.close(); show(i, 0); };
    return b;
  }));
  o.showModal();
}

// ---------- notes window, kept in step with the slides ----------
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function notes() {
  const s = slides[cur], n = slides[cur + 1], end = slides.slice(0, cur + 1).reduce((a, x) => a + Number(x.dataset.time), 0);
  $('p-title').textContent = `${cur + 1}. ${s.dataset.title}`; $('p-notes').textContent = s.dataset.notes;
  $('p-next').textContent = `Étape ${step} sur ${steps(s)}. Finir cette page avant ${clock(end)}. ${n ? 'Ensuite : ' + n.dataset.title : 'Dernière page.'}`;
}
if (presenter) {
  let t0 = 0, spent = 0;
  document.title = 'LaFitoura, notes'; $('stage').hidden = $('nav').hidden = true; $('presenter').hidden = false;
  $('presenter').innerHTML = '<header><span id="clock"></span><button id="go">Démarrer</button><button id="zero">Remettre à zéro</button><button id="p-prev">← Précédent</button><button id="p-go">Suivant →</button></header><h2 id="p-title"></h2><p id="p-notes"></p><p id="p-next"></p>';
  const now = () => spent + (t0 ? (Date.now() - t0) / 1000 : 0);
  const tick = () => { $('clock').textContent = `${clock(now())} / 3:00`; $('clock').classList.toggle('late', now() > 180); };
  $('go').onclick = () => { if (t0) { spent = now(); t0 = 0; } else t0 = Date.now(); $('go').textContent = t0 ? 'Pause' : 'Reprendre'; };
  $('zero').onclick = () => { t0 = spent = 0; $('go').textContent = 'Démarrer'; tick(); };
  $('p-prev').onclick = prev; $('p-go').onclick = next; setInterval(tick, 250); tick();
}
// slides follow the notes window and the reverse, but two slide windows stay independent
if (bus) bus.onmessage = e => {
  if (e.data.hello) { if (!presenter) bus.postMessage({ i: cur, s: step, notes: false }); } else if (e.data.notes !== presenter) show(e.data.i, e.data.s, false);
};

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ($('overview').open && key !== 'o') return;
  if (e.target.closest?.('input')) { if (key === 'Escape') e.target.blur(); if (key !== 'PageDown' && key !== 'PageUp') return; }
  if (key === ' ' && e.target.closest?.('button')) return;
  const run = { ArrowRight: next, ArrowDown: next, PageDown: next, ' ': next, ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Home: () => show(0, 0), End: () => show(N - 1, 0), o: overview, f: full, n: openNotes }[key];
  if (run) { e.preventDefault(); run(); }
});
$('next').onclick = next; $('prev').onclick = prev; $('over').onclick = overview; $('full').onclick = full; $('pres').onclick = openNotes;

let tx = 0, ty = 0;
addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) dx < 0 ? next() : prev(); });

let idle;
const wake = () => { $('nav').classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => $('nav').classList.add('idle'), 2500); };
addEventListener('pointermove', wake); wake();
addEventListener('resize', fit); fit();
addEventListener('hashchange', () => { if (fromHash() !== cur) show(fromHash(), 0); });
setTimeout(() => {   // the first page is there at once, only its content is animated
  $('stage').classList.add('boot'); show(fromHash(), 0, false); if (presenter) bus?.postMessage({ hello: 1 });
  setTimeout(() => $('stage').classList.remove('boot'), 200);
}, 60);
})();
