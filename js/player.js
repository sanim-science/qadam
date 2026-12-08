// Плеер истории. Два режима:
//  watch — история идёт сама, как видео (видеомоделирование);
//  play  — ребёнок нажимает, куда идти, и сам выбирает ответы.
// Спокойный режим убирает движение: герой не идёт, а плавно появляется на месте.
import { SCENES, icon, sceneBackground, sceneFront } from './scenes.js';
import { childSVG, adultSVG } from './avatar.js';
import { startSpot } from './generator.js';
import { REWARDS, CALMERS } from './library.js';
import { say, stopAudio } from './audio.js';
import { voiceKey } from './state.js';
import { t, tr } from './i18n.js';
import { esc, sleep } from './ui.js';

const FIG = 0.85; // масштаб фигур в сцене
const NPC_KIND = { teacher: g => (g === 'm' ? 'teacher_m' : 'teacher_f'), doctor: g => (g === 'm' ? 'doctor_m' : 'doctor_f'), nurse: () => 'nurse', mom: () => 'mom' };

function wrap(text, max = 22) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max && line) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

export function createPlayer(root, { story, profile, photos = {}, mode = 'watch', calm = false, lang, onExit, onFinish }) {
  let index = 0;
  let alive = true;
  let busy = false;
  let pendingWalk = null;
  let autoTimer = null;
  let cancelCalm = null;
  let run = 0; // номер текущего шага: устаревшие асинхронные ветки по нему выходят
  const steps = story.steps;
  const name = profile?.name || '';

  root.innerHTML = `
    <div class="player" data-mode="${mode}" data-calm="${calm}">
      <header class="pl-top">
        <button class="icon-btn" id="pl-exit" aria-label="${t('back')}">${icon('back')}</button>
        <div class="pl-title">${esc(tr(story.title, lang))}</div>
        <button class="icon-btn calm-btn" id="calm" aria-pressed="${calm}" aria-label="${t('pl_calm_mode')}" title="${t('pl_calm_mode')}">${icon('leaf', 20)}</button>
        <div class="seg" role="group">
          <button class="seg-btn" data-mode="watch" aria-pressed="${mode === 'watch'}">${icon('eye', 18)}<span>${t('pl_watch')}</span></button>
          <button class="seg-btn" data-mode="play" aria-pressed="${mode === 'play'}">${icon('gamepad', 18)}<span>${t('pl_play')}</span></button>
        </div>
      </header>
      <ol class="plan" id="plan">${steps.map((s, i) => `<li data-i="${i}" title="${esc(tr(SCENES[s.scene].title, lang))}">${icon(s.calm ? (CALMERS[s.calm]?.icon || 'breathe') : SCENES[s.scene].icon, 20)}</li>`).join('')}</ol>
      <div class="stage" id="stage">
        <svg viewBox="0 0 400 300" id="svg" role="img" aria-label="">
          <g id="l-bg"></g><g id="l-photo"></g><g id="l-npc"></g><g id="l-front"></g>
          <g id="l-target"></g>
          <g id="l-avatar" class="avatar">${childSVG(profile?.avatar, { backpack: story.situation === 'school' })}</g>
          <g id="l-bubble"></g>
        </svg>
      </div>
      <section class="pl-card">
        <p class="narration" id="narr" aria-live="polite"></p>
        <div id="choice"></div>
        <div class="pl-controls">
          <button class="icon-btn big" id="replay" aria-label="${t('vo_play')}">${icon('speaker')}</button>
          <button class="btn primary" id="next" disabled>${t('pl_next')} ${icon('next', 18)}</button>
        </div>
      </section>
      <div class="overlay hidden" id="overlay"></div>
    </div>`;

  const $ = s => root.querySelector(s);
  const svg = $('#svg');
  const av = $('#l-avatar');
  const player = $('.player');
  let sceneId = null;

  const isCalm = () => player.dataset.calm === 'true';
  const isWatch = () => player.dataset.mode === 'watch';

  function placeAvatar(spotKey, animate) {
    const [x, y] = SCENES[steps[index].scene].spots[spotKey];
    av.classList.toggle('moving', !!animate && !isCalm());
    av.style.transition = animate && !isCalm() ? 'transform 1.4s ease-in-out' : 'none';
    if (animate && isCalm()) {
      av.style.opacity = '0';
      av.style.transform = `translate(${x}px, ${y}px) scale(${FIG})`;
      requestAnimationFrame(() => { av.style.transition = 'opacity .6s'; av.style.opacity = '1'; });
    } else {
      av.style.opacity = '1';
      av.style.transform = `translate(${x}px, ${y}px) scale(${FIG})`;
    }
  }

  function drawScene(step) {
    const sc = SCENES[step.scene];
    $('#l-bg').innerHTML = sceneBackground(step.scene);
    const photo = photos[step.scene];
    $('#l-photo').innerHTML = sc.photo && photo
      ? `<g class="photo-frame"><rect x="${sc.photo.x - 3}" y="${sc.photo.y - 3}" width="${sc.photo.w + 6}" height="${sc.photo.h + 6}" rx="7" fill="#fff"/>
         <clipPath id="clip-${step.scene}"><rect x="${sc.photo.x}" y="${sc.photo.y}" width="${sc.photo.w}" height="${sc.photo.h}" rx="5"/></clipPath>
         <image href="${photo}" x="${sc.photo.x}" y="${sc.photo.y}" width="${sc.photo.w}" height="${sc.photo.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-${step.scene})"/></g>`
      : '';
    $('#l-front').innerHTML = sceneFront(step.scene);
    svg.setAttribute('aria-label', tr(sc.title, lang));
  }

  function drawNpcs(step) {
    const sc = SCENES[step.scene];
    $('#l-npc').innerHTML = (step.npcs || []).filter(k => sc.npcs[k]).map(k => {
      const [x, y] = sc.npcs[k];
      const g = k === 'teacher' ? profile?.teacherGender : k === 'doctor' ? profile?.doctorGender : 'f';
      return `<g transform="translate(${x} ${y}) scale(${FIG})">${adultSVG(NPC_KIND[k](g))}</g>`;
    }).join('');
  }

  function drawBubble(step) {
    const box = $('#l-bubble');
    if (!step.say) { box.innerHTML = ''; return; }
    const [x, y] = SCENES[step.scene].npcs[step.say.who] || [200, 260];
    const lines = wrap(tr(step.say, lang));
    const w = 150;
    const h = 16 + lines.length * 15;
    const bx = Math.max(6, Math.min(394 - w, x - w / 2 + 40));
    const by = Math.max(6, y - 196 - h);
    box.innerHTML = `
      <g class="bubble">
        <rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="12" fill="#FFFFFF" stroke="#2E7D74" stroke-width="2"/>
        <path d="M${x + 4} ${by + h - 1} l8 14 l6 -14 z" fill="#FFFFFF" stroke="#2E7D74" stroke-width="2" stroke-linejoin="round"/>
        <rect x="${x + 2}" y="${by + h - 4}" width="18" height="5" fill="#FFFFFF"/>
        ${lines.map((l, i) => `<text x="${bx + w / 2}" y="${by + 21 + i * 15}" text-anchor="middle" font-size="12" font-weight="700" fill="#1F2F3A" font-family="system-ui, sans-serif">${esc(l)}</text>`).join('')}
      </g>`;
  }

  function showTarget(spotKey) {
    const [x, y] = SCENES[steps[index].scene].spots[spotKey];
    $('#l-target').innerHTML = `<g class="target" transform="translate(${x} ${y - 6})">
      <ellipse cx="0" cy="4" rx="28" ry="8" fill="#F4C152" opacity=".35"/>
      <path d="M0 -14 l4.5 9.5 10.5 1 -8 7 2.4 10.4 -9.4 -5.6 -9.4 5.6 2.4 -10.4 -8 -7 10.5 -1 z" fill="#F4C152" stroke="#C99A3C" stroke-width="1.5"/></g>`;
    const n = $('#narr');
    n.textContent = t('pl_tap_go');
    n.classList.add('tap-hint');
  }
  function clearTarget() {
    $('#l-target').innerHTML = '';
    const n = $('#narr');
    n.classList.remove('tap-hint');
    n.textContent = '';
  }

  function markPlan() {
    root.querySelectorAll('#plan li').forEach((li, i) => {
      li.classList.toggle('done', i < index);
      li.classList.toggle('current', i === index);
    });
    root.querySelector('#plan li.current')?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: isCalm() ? 'auto' : 'smooth' });
  }

  const audioKey = part => voiceKey(story.id, steps[index].id, part, lang);

  // Без голоса (нет записи и нет синтеза) в режиме «смотреть» даём время прочитать и рассмотреть.
  const readTime = text => Math.min(7000, 1400 + String(text).length * 55);

  async function speakStep(step) {
    const my = run;
    const how = await say({ key: audioKey('text'), text: tr(step.text, lang), lang });
    if (!alive || my !== run) return;
    if (how === 'none' && isWatch()) await sleep(readTime(tr(step.text, lang)));
    if (!alive || my !== run || !step.say) return;
    const how2 = await say({ key: audioKey('say'), text: tr(step.say, lang), lang });
    if (how2 === 'none' && isWatch() && alive && my === run) await sleep(readTime(tr(step.say, lang)));
  }

  function enableNext(on = true) { $('#next').disabled = !on; }

  function schedule(fn, ms) {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => { if (alive) fn(); }, ms);
  }

  async function calmCard(step) {
    const calmer = step.calm;
    const ov = $('#overlay');
    const breathe = calmer === 'breathe';
    ov.innerHTML = `
      <div class="calm-card" role="dialog" aria-label="${t('pl_calm_title')}">
        <h3>${t('pl_calm_title')}</h3>
        ${breathe
          ? `<div class="breath"><div class="breath-ring"></div><span class="breath-word">${t('pl_breathe_in')}</span></div>`
          : `<div class="calm-icon">${icon(CALMERS[calmer]?.icon || 'breathe', 72)}</div><p class="calm-label">${esc(tr(CALMERS[calmer]?.short, lang))}</p>`}
        <button class="btn primary" id="calm-done">${t('pl_done')}</button>
      </div>`;
    ov.classList.remove('hidden');
    let word = null;
    if (breathe) {
      let inhale = true;
      word = setInterval(() => {
        inhale = !inhale;
        const el = ov.querySelector('.breath-word');
        if (el) el.textContent = inhale ? t('pl_breathe_in') : t('pl_breathe_out');
      }, 4000);
    }
    await new Promise(resolve => {
      ov.querySelector('#calm-done').addEventListener('click', resolve, { once: true });
      if (isWatch()) setTimeout(resolve, breathe ? 8500 : 3500);
      cancelCalm = resolve;
    });
    cancelCalm = null;
    clearInterval(word);
    ov.classList.add('hidden');
    ov.innerHTML = '';
  }

  function renderChoice(step, my) {
    const box = $('#choice');
    if (!step.choice) { box.innerHTML = ''; return Promise.resolve(); }
    box.innerHTML = `
      <p class="question">${esc(tr(step.choice.q, lang))}</p>
      <div class="options">${step.choice.options.map(o => `
        <button class="option" data-id="${o.id}" data-good="${o.good}">
          <span class="opt-icon">${icon(o.icon, 30)}</span><span>${esc(tr(o.label, lang))}</span>
        </button>`).join('')}</div>
      <p class="reply hidden" id="reply" aria-live="polite"></p>`;
    return new Promise(resolve => {
      const pick = async btn => {
        const o = step.choice.options.find(x => x.id === btn.dataset.id);
        box.querySelectorAll('.option').forEach(b => b.classList.remove('picked'));
        btn.classList.add('picked');
        const rep = box.querySelector('#reply');
        rep.textContent = tr(o.reply, lang);
        rep.classList.remove('hidden');
        rep.classList.toggle('soft', !o.good);
        if (!o.good) box.querySelectorAll('.option[data-good="true"]').forEach(b => b.classList.add('hint'));
        await say({ key: null, text: tr(o.reply, lang), lang });
        if (my !== run) return;
        if (o.good) resolve();
        else enableNext(true); // можно и дальше — проигрыша нет
      };
      box.querySelectorAll('.option').forEach(b => b.addEventListener('click', () => pick(b)));
      if (isWatch()) {
        // В режиме «смотреть» история сама показывает правильное поведение.
        setTimeout(() => {
          const good = box.querySelector('.option[data-good="true"]');
          if (alive && my === run && isWatch() && good) pick(good);
        }, 1800);
      }
    });
  }

  async function runStep() {
    if (!alive) return;
    const my = ++run;
    pendingWalk?.(); // старый шаг, ждавший нажатия, отпускаем — он выйдет по номеру
    cancelCalm?.();
    const live = () => alive && my === run;
    busy = true;
    stopAudio();
    clearTimeout(autoTimer);
    enableNext(false);
    const step = steps[index];
    const from = startSpot(steps, index);
    if (step.scene !== sceneId) {
      sceneId = step.scene;
      drawScene(step);
      placeAvatar(from, false);
    }
    drawNpcs(step);
    drawBubble({});
    $('#narr').textContent = '';
    $('#choice').innerHTML = '';
    markPlan();

    if (from !== step.at) {
      if (isWatch()) await sleep(600);
      else {
        showTarget(step.at);
        await new Promise(resolve => { pendingWalk = resolve; });
        if (!live()) return;
        pendingWalk = null;
        clearTarget();
      }
      if (!live()) return;
      placeAvatar(step.at, true);
      await sleep(isCalm() ? 700 : 1450);
      av.classList.remove('moving');
    }
    if (!live()) return;
    $('#narr').textContent = tr(step.text, lang);
    drawBubble(step);
    await speakStep(step);
    if (!live()) return;
    if (step.calm) await calmCard(step);
    if (!live()) return;
    if (step.choice) {
      await say({ key: audioKey('q'), text: tr(step.choice.q, lang), lang });
      await renderChoice(step, my);
    }
    if (!live()) return;
    busy = false;
    enableNext(true);
    if (isWatch()) schedule(() => live() && isWatch() && next(), step.choice ? 2200 : 1400);
  }

  function next() {
    if (busy && !$('#next').disabled) busy = false;
    if (busy) return;
    stopAudio();
    if (index < steps.length - 1) {
      index++;
      runStep();
    } else finish();
  }

  function finish() {
    clearTimeout(autoTimer);
    markPlan();
    root.querySelectorAll('#plan li').forEach(li => li.classList.add('done'));
    const rw = REWARDS[story.reward] || REWARDS.default;
    const ov = $('#overlay');
    ov.innerHTML = `
      <div class="end-card">
        <div class="sticker">${icon(rw.icon, 84)}</div>
        <h3>${esc(t('pl_end_title', { name }))}</h3>
        <p>${esc(t('pl_end_text', { reward: tr(rw, lang) }))}</p>
        <div class="btn-row">
          <button class="btn" id="again">${icon('refresh', 18)} ${t('pl_again')}</button>
          <button class="btn primary" id="home">${t('pl_home')}</button>
        </div>
      </div>`;
    ov.classList.remove('hidden');
    try { onFinish?.(isWatch() ? 'watch' : 'play'); } catch { /* счётчик не должен ломать плеер */ }
    say({ key: null, text: `${t('pl_end_title', { name })} ${t('pl_end_text', { reward: tr(rw, lang) })}`, lang });
    ov.querySelector('#again').addEventListener('click', () => {
      stopAudio();
      ov.classList.add('hidden'); ov.innerHTML = '';
      index = 0; sceneId = null; runStep();
    });
    ov.querySelector('#home').addEventListener('click', () => onExit?.());
  }

  // События
  $('#stage').addEventListener('click', () => pendingWalk?.());
  $('#next').addEventListener('click', () => { clearTimeout(autoTimer); busy = false; next(); });
  $('#replay').addEventListener('click', () => speakStep(steps[index]));
  $('#pl-exit').addEventListener('click', () => onExit?.());
  $('#calm').addEventListener('click', e => {
    const on = player.dataset.calm !== 'true';
    player.dataset.calm = String(on);
    e.currentTarget.setAttribute('aria-pressed', String(on));
  });
  root.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => {
    player.dataset.mode = b.dataset.mode;
    root.querySelectorAll('.seg-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (b.dataset.mode === 'watch') pendingWalk?.();
  }));

  runStep();

  return () => {
    alive = false;
    cancelCalm?.();
    clearTimeout(autoTimer);
    stopAudio();
    pendingWalk?.();
  };
}
