// Точка входа: загрузка данных, маршруты по адресу после #, регистрация service worker.
import { loadState, state } from './state.js';
import { getLang, setLang } from './i18n.js';
import { warmVoices } from './audio.js';
import { SCENE_ART } from './scenes.js';
import { PEOPLE_ART } from './people.js';
import * as home from './screens/home.js';
import * as profile from './screens/profile.js';
import * as stories from './screens/stories.js';
import * as play from './screens/play.js';
import * as voice from './screens/voice.js';
import * as print from './screens/print.js';

const ROUTES = [
  [/^#?\/?$/, home],
  [/^#\/profile$/, profile],
  [/^#\/stories\/(?<situation>school|doctor)$/, stories],
  [/^#\/play\/(?<situation>school|doctor)\/(?<variant>usual|calm|oops)$/, play],
  [/^#\/voice\/(?<situation>school|doctor)\/(?<variant>usual|calm|oops)$/, voice],
  [/^#\/print\/(?<situation>school|doctor)\/(?<variant>usual|calm|oops)$/, print]
];

const root = document.getElementById('app');
let cleanup = null;
let token = 0;

async function route() {
  const [path, qs = ''] = location.hash.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs));
  try { cleanup?.(); } catch { /* экран уже закрыт */ }
  cleanup = null;
  const my = ++token;

  const match = ROUTES.map(([re, mod]) => [path.match(re), mod]).find(([m]) => m);
  if (!match) { location.replace('#/'); return; }
  const [m, mod] = match;
  if (!state.profile && mod !== home && mod !== profile) { location.replace('#/'); return; }

  const ctx = { params: m.groups || {}, query, rerender: route, isCurrent: () => my === token };
  try {
    const c = await mod.render(root, ctx);
    if (my === token) cleanup = typeof c === 'function' ? c : null;
    else if (typeof c === 'function') c();
  } catch (e) {
    console.error(e);
    root.innerHTML = `<main class="wrap"><p class="notice warn">Error: ${String(e?.message || e).replace(/</g, '&lt;')}</p><a class="btn" href="#/">Qadam</a></main>`;
  }
  if (my === token && !document.body.classList.contains('playing')) window.scrollTo(0, 0);
}

async function start() {
  setLang(getLang());
  await loadState();
  warmVoices();
  // Фоны сцен грузим заранее, чтобы в плеере они появлялись сразу.
  [...SCENE_ART, ...PEOPLE_ART].forEach(src => { const img = new Image(); img.src = src; });
  window.addEventListener('hashchange', route);
  await route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

start();
