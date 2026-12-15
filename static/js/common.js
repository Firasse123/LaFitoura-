// Shared by every page: top bar, API calls, small helpers.
export const $ = id => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const num = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
export const one = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const C = { ember: '#b5402f', amber: '#dd9630', moss: '#3f7a4a', lake: '#2b7d9c', ink: '#1d3b36' };
export const riskColor = r => r >= 75 ? C.ember : r >= 65 ? C.amber : C.moss;

const PAGES = [['/', 'Accueil'], ['/risque', 'Risque par lots'], ['/graphe', 'Graphe'], ['/methode', 'Méthode']];

/** Create an element. Text always goes through textContent. */
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k in e) e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== undefined));
  return e;
}

// One request at a time, so an old answer never overwrites a newer one.
let queue = Promise.resolve();
export function api(path, body) {
  const run = queue.then(async () => {
    let r;
    try {
      r = await fetch('/api/' + path, body === undefined ? {} : {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch { throw new Error('Le serveur ne répond pas. Relancez uvicorn, puis réessayez.'); }
    if (r.status === 409) throw new Error('Le graphe a changé. Reposez la question.');
    if (!r.ok) throw new Error(r.status === 422 ? 'Vérifiez les valeurs saisies.' : `Le serveur a répondu avec une erreur ${r.status}.`);
    return r.json();
  });
  queue = run.catch(() => {});
  return run;
}
let toastTimer;
export function toast(text) {
  let t = $('toast');
  if (!t) document.body.append(t = el('div', { id: 'toast', role: 'alert' }));
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
}
export const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(e.message); } };

/** Count up or down to a number. */
export function count(node, to) {
  const from = node._n || 0, t0 = performance.now(); node._n = to;
  if (calm) { node.textContent = num(to); return; }
  (function step() {
    if (node._n !== to) return;
    const k = 1 - (1 - Math.min(1, (performance.now() - t0) / 800)) ** 3;
    node.textContent = num(k === 1 ? to : Math.round(from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
  })();
}

/** Build the top bar, then call render(state, isReset) now, after a reset, and when coming back to the page. */
export function start(render) {
  const tagDry = el('span', { className: 'tag dry', textContent: 'Sécheresse simulée', hidden: true });
  const paint = (state, reset) => {
    tagDry.hidden = !state.settings.drought;
    document.body.classList.toggle('is-dry', state.settings.drought);
    render(state, reset);
  };
  const nav = el('nav', { 'aria-label': 'Pages' });
  for (const [href, label] of PAGES) {
    const a = el('a', { href, textContent: label });
    if (href === location.pathname) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  const reset = el('button', { className: 'link', type: 'button', textContent: 'Réinitialiser', onclick: guard(async () => paint(await api('reset', {}), true)) });
  document.body.prepend(el('header', { className: 'bar' }, el('div', {},
    el('a', { className: 'brand', href: '/', textContent: 'LaFitoura' }), nav,
    el('div', { className: 'tags' }, tagDry, el('span', { className: 'tag', textContent: 'Données simulées' }), reset))));
  document.body.append(el('footer', { className: 'foot', textContent:
    'Les lots, les arbres, les sols et le climat sont simulés. Les risques et les gains sont des estimations, à valider par un agronome. Photos satellites : Sentinel-2 cloudless 2016, s2maps.eu, par EOX IT Services GmbH (contient des données Copernicus Sentinel modifiées 2016 et 2017). Elles ne servent pas au calcul. Photos d\'oliviers : illustrations, crédits dans la page Méthode.' }));
  const load = guard(async () => paint(await api('state'), false));
  addEventListener('pageshow', e => { if (e.persisted) load(); });
  load();
  return paint;
}

/** Drought button of the risk page. */
export function droughtButton(btn, paint, after) {
  btn.addEventListener('click', guard(async () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    paint(await api('settings', { drought: on })); after?.(on);
  }));
}
export function setDrought(btn, state) {
  btn.setAttribute('aria-pressed', state.settings.drought);
  btn.textContent = state.settings.drought ? 'Arrêter la sécheresse' : 'Simuler une sécheresse';
}
