// Озвучка голосом мамы: каждая фраза истории записывается отдельно, на текущем языке.
import { t, tr, getLang } from '../i18n.js';
import { SITUATIONS, icon } from '../scenes.js';
import { VARIANTS } from '../library.js';
import { resolveStory } from '../generator.js';
import { say, stopAudio, startRecording } from '../audio.js';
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

  return () => {
    stopAudio();
    if (recorder) recorder.stop().catch?.(() => {});
  };
}
