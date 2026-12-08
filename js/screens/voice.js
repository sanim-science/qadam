// Озвучка голосом мамы: каждая фраза истории записывается отдельно, на текущем языке.
import { t, tr, getLang } from '../i18n.js';
import { SITUATIONS, icon } from '../scenes.js';
import { VARIANTS } from '../library.js';
import { resolveStory } from '../generator.js';
import { say, stopAudio, startRecording, openMic } from '../audio.js';
import { prefersReducedMotion } from '../ui.js';
import { state, getStories, getVoice, saveVoice, deleteVoice } from '../state.js';
import { esc, toast } from '../ui.js';
import { topbar, bindTopbar, storyLines, stepIcon, go } from './common.js';

export async function render(root, ctx) {
  const { situation, variant } = ctx.params;
  const lang = getLang();
  const list = await getStories(situation);
  const item = list.find(x => x.variant === variant);
  if (!item) { go(`#/stories/${situation}`); return; }
  const story = resolveStory(item.template, state.profile);
  const lines = storyLines(story, lang);
  const have = await Promise.all(lines.map(l => getVoice(l.key).then(Boolean).catch(() => false)));
  if (!ctx.isCurrent()) return;

  let recorder = null;
  let recKey = null;

  const row = (l, i) => `
    <li class="line ${have[i] ? 'has' : ''}" data-i="${i}">
      <span class="line-icon">${icon(stepIcon(l.step), 20)}</span>
      <div class="line-body">
        <span class="line-part">${t('vo_part_' + l.part)}</span>
        <p class="line-text">${esc(l.text)}</p>
      </div>
      <div class="line-actions">
        <button type="button" class="icon-btn rec" data-act="rec" aria-label="${t('vo_record')}">${icon('mic', 20)}</button>
        <button type="button" class="icon-btn" data-act="play" aria-label="${t('vo_play')}" ${have[i] ? '' : 'disabled'}>${icon('play', 20)}</button>
        <button type="button" class="icon-btn" data-act="del" aria-label="${t('vo_delete')}" ${have[i] ? '' : 'disabled'}>${icon('trash', 20)}</button>
      </div>
    </li>`;

  const count = () => have.filter(Boolean).length;

  root.innerHTML = `
    ${topbar({ back: `#/stories/${situation}`, title: t('vo_title') })}
    <main class="wrap">
      <h2 class="h2">${esc(tr(SITUATIONS[situation].title))}: ${esc(tr(VARIANTS[variant]))}</h2>
      <p class="muted">${t('vo_hint')}</p>
      <p class="notice">${icon('speaker', 18)} <span>${t('vo_lang_note', { lang: t('st_lang_' + lang) })}</span></p>
      <section class="card rec-all">
        <button class="btn primary wide" id="rec-all">${icon('mic', 20)} ${t('vo_all')}</button>
        <p class="muted small">${t('vo_all_hint')}</p>
      </section>
      <p class="progress-line" id="count">${t('vo_done_n', { n: count(), m: lines.length })}</p>
      <ol class="lines">${lines.map(row).join('')}</ol>
      <a class="btn primary wide" href="#/play/${situation}/${variant}?mode=watch">${icon('play', 18)} ${t('vo_listen_all')}</a>
    </main>`;
  bindTopbar(root, ctx.rerender);

  const update = i => {
    const li = root.querySelector(`.line[data-i="${i}"]`);
    li.classList.toggle('has', have[i]);
    li.querySelector('[data-act="play"]').disabled = !have[i];
    li.querySelector('[data-act="del"]').disabled = !have[i];
    root.querySelector('#count').textContent = t('vo_done_n', { n: count(), m: lines.length });
  };

  async function stopRec() {
    if (!recorder) return;
    const i = lines.findIndex(l => l.key === recKey);
    const btn = root.querySelector(`.line[data-i="${i}"] [data-act="rec"]`);
    const blob = await recorder.stop();
    recorder = null; recKey = null;
    btn?.classList.remove('on');
    btn?.setAttribute('aria-label', t('vo_record'));
    if (btn) btn.innerHTML = icon('mic', 20);
    if (blob.size > 800) {
      await saveVoice(lines[i].key, blob);
      have[i] = true;
      update(i);
      toast(t('vo_saved'));
    }
  }

  root.querySelectorAll('.line').forEach(li => {
    const i = Number(li.dataset.i);
    const l = lines[i];
    li.querySelector('[data-act="rec"]').addEventListener('click', async e => {
      const btn = e.currentTarget;
      stopAudio();
      if (recorder && recKey === l.key) { await stopRec(); return; }
      if (recorder) await stopRec();
      try {
        recorder = await startRecording();
        recKey = l.key;
        btn.classList.add('on');
        btn.setAttribute('aria-label', t('vo_stop'));
        btn.innerHTML = icon('pause', 20);
        toast(t('vo_recording'), 1500);
      } catch {
        recorder = null; recKey = null;
        toast(t('vo_no_mic'));
      }
    });
    li.querySelector('[data-act="play"]').addEventListener('click', () => say({ key: l.key, text: l.text, lang }));
    li.querySelector('[data-act="del"]').addEventListener('click', async () => {
      await deleteVoice(l.key);
      have[i] = false;
      update(i);
    });
  });

  // ——— Суфлёр: «записать всё подряд» ———
  let mic = null;
  let take = null;
  let tick = null;
  let at = 0;
  let overlay = null;

  const fmt = ms => { const sec = Math.floor(ms / 1000); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

  function drawLine() {
    const l = lines[at];
    const nxt = lines[at + 1];
    const last = at === lines.length - 1;
    overlay.querySelector('.pr-count').textContent = `${at + 1} / ${lines.length}`;
    overlay.querySelector('.pr-bar span').style.width = `${Math.round((at / lines.length) * 100)}%`;
    overlay.querySelector('.pr-icon').innerHTML = icon(stepIcon(l.step), 28);
    overlay.querySelector('.pr-part').textContent = t('vo_part_' + l.part);
    overlay.querySelector('.pr-text').textContent = l.text;
    overlay.querySelector('.pr-next').textContent = nxt ? `${t('vo_upnext')} ${nxt.text}` : '';
    overlay.querySelector('#pr-next').innerHTML = last ? `${icon('check', 20)} ${t('vo_finish')}` : `${t('vo_next')} ${icon('next', 20)}`;
    overlay.querySelector('#pr-back').disabled = at === 0;
  }

  function startTake() {
    take = mic.record();
    const timeEl = overlay.querySelector('.pr-time');
    timeEl.textContent = '0:00';
    clearInterval(tick);
    tick = setInterval(() => { timeEl.textContent = fmt(Date.now() - take.startedAt); }, 250);
  }

  async function dropTake() {
    clearInterval(tick);
    if (take) { const t0 = take; take = null; await t0.stop(); }
  }

  async function keepTake() {
    clearInterval(tick);
    if (!take) return;
    const t0 = take; take = null;
    const blob = await t0.stop();
    if (blob.size > 800 && Date.now() - t0.startedAt > 500) {
      await saveVoice(lines[at].key, blob);
      have[at] = true;
      update(at);
    }
  }

  // Двойное нажатие не должно перескочить фразу: пока идёт переход, новые нажатия игнорируем.
  let moving = false;
  const once = fn => async () => {
    if (moving || !overlay) return;
    moving = true;
    try { await fn(); } finally { moving = false; }
  };

  const prNext = once(async () => {
    await keepTake();
    if (at >= lines.length - 1) return prDone();
    at += 1;
    drawLine();
    startTake();
  });

  const prAgain = once(async () => {
    await dropTake();
    startTake();
  });

  const prBack = once(async () => {
    if (at === 0) return;
    await dropTake();
    at -= 1;
    drawLine();
    startTake();
  });

  function closeMic() {
    clearInterval(tick);
    take?.stop();
    take = null;
    mic?.close();
    mic = null;
  }

  function prDone() {
    closeMic();
    overlay.innerHTML = `
      <div class="pr-done">
        <div class="sticker">${icon('check', 64)}</div>
        <h3>${t('vo_done_title')}</h3>
        <p>${t('vo_done_text', { n: count(), m: lines.length })}</p>
        <div class="btn-row">
          <a class="btn primary" href="#/play/${situation}/${variant}?mode=watch">${icon('play', 18)} ${t('vo_listen_all')}</a>
          <button class="btn" id="pr-close2">${t('vo_close')}</button>
        </div>
      </div>`;
    overlay.querySelector('#pr-close2').addEventListener('click', prClose);
    overlay.querySelector('a').addEventListener('click', () => { overlay?.remove(); overlay = null; });
  }

  async function prClose() {
    await dropTake();
    closeMic();
    overlay?.remove();
    overlay = null;
    document.removeEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (!overlay || !take) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); prNext(); }
    else if (e.key === 'Escape') prClose();
  }

  root.querySelector('#rec-all').addEventListener('click', async () => {
    stopAudio();
    if (recorder) await stopRec();
    try {
      mic = await openMic();
    } catch {
      toast(t('vo_no_mic'));
      return;
    }
    const first = have.findIndex(h => !h);
    at = first >= 0 ? first : 0;
    overlay = document.createElement('div');
    overlay.className = 'prompter' + (prefersReducedMotion() ? ' calm' : '');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="pr-top">
        <button class="btn small ghost" id="pr-close">${t('vo_close')}</button>
        <span class="pr-count"></span>
      </div>
      <div class="pr-bar"><span></span></div>
      <div class="pr-body">
        <p class="pr-meta"><span class="pr-icon"></span><span class="pr-part"></span></p>
        <p class="pr-text"></p>
        <p class="pr-next"></p>
      </div>
      <p class="pr-status"><span class="rec-dot"></span> ${t('vo_rec_now')} <span class="pr-time">0:00</span></p>
      <p class="pr-tip">${t('vo_tip')}</p>
      <div class="pr-actions">
        <button class="btn" id="pr-back">${icon('back', 18)} ${t('vo_back')}</button>
        <button class="btn" id="pr-again">${icon('refresh', 18)} ${t('vo_again')}</button>
        <button class="btn primary big" id="pr-next"></button>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#pr-close').addEventListener('click', prClose);
    overlay.querySelector('#pr-next').addEventListener('click', prNext);
    overlay.querySelector('#pr-again').addEventListener('click', prAgain);
    overlay.querySelector('#pr-back').addEventListener('click', prBack);
    document.addEventListener('keydown', onKey);
    drawLine();
    startTake();
  });

  return () => {
    stopAudio();
    if (recorder) recorder.stop().catch?.(() => {});
    closeMic();
    overlay?.remove();
    document.removeEventListener('keydown', onKey);
  };
}
