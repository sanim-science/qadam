// Истории одной ситуации: создать (генератор + ИИ), открыть, озвучить, отметить, как прошло в жизни.
import { t, tr, getLang } from '../i18n.js';
import { SITUATIONS, icon } from '../scenes.js';
import { VARIANTS } from '../library.js';
import { buildTemplates, features, resolveStory } from '../generator.js';
import { aiAvailable, rewriteTemplate } from '../ai.js';
import { canSynthesize, warmVoices, aiVoiceAvailable } from '../audio.js';
import { state, getStories, saveStories, getVoice, deleteVoice, addFeedback, getFeedback, getViews, getAnxiety, addAnxiety } from '../state.js';
import { esc, toast, fmtDate } from '../ui.js';
import { topbar, bindTopbar, miniPlan, storyLines, allVoiceKeys, go } from './common.js';

async function countVoices(story, lang) {
  const lines = storyLines(story, lang);
  const have = await Promise.all(lines.map(l => getVoice(l.key).then(Boolean).catch(() => false)));
  return { n: have.filter(Boolean).length, m: lines.length };
}

function loader(text) {
  return `
    <div class="loader card" role="status">
      <ol class="plan loading" aria-hidden="true">${['door', 'hanger', 'desk', 'bell', 'plate', 'home'].map(n => `<li>${icon(n, 20)}</li>`).join('')}</ol>
      <p>${esc(text)}</p>
    </div>`;
}

// Создать три истории: шаблоны из библиотеки, затем (если подключён) ИИ подстраивает текст.
export async function generate(situation, profile, onStage = () => {}) {
  const templates = buildTemplates(situation, profile);
  onStage('build');
  const useAI = await aiAvailable();
  if (useAI) onStage('ai');
  const feats = features(profile);
  const results = await Promise.all(templates.map(async tpl => {
    if (!useAI) return { template: tpl, ai: false, aiError: null };
    const r = await rewriteTemplate(tpl, feats);
    return { template: r.story, ai: r.applied > 0 && !r.errors.length, aiError: r.errors.length ? r.errors.slice(0, 3).join('; ') : null };
  }));
  const now = Date.now();
  return results.map(r => ({
    id: r.template.id,
    variant: r.template.variant,
    template: r.template,
    ai: r.ai,
    aiTried: useAI,
    aiError: r.aiError,
    profileAt: profile.updatedAt || 0,
    createdAt: now
  }));
}

// Шкала 1–5: 1 — спокоен, 5 — очень тревожно.
function scale(id, selected) {
  return `
    <div class="scale" id="${id}" role="group">
      ${[1, 2, 3, 4, 5].map(v => `<button type="button" class="scale-btn s${v}" data-v="${v}" aria-pressed="${selected === v}">${v}</button>`).join('')}
    </div>
    <div class="scale-ends"><span>1 — ${t('an_low')}</span><span>5 — ${t('an_high')}</span></div>`;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* запасной путь ниже */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

export async function render(root, ctx) {
  const situation = ctx.params.situation;
  const sit = SITUATIONS[situation];
  const lang = getLang();
  await warmVoices();
  let list = await getStories(situation);
  const voices = await Promise.all(list.map(item => countVoices(item.template, lang)));
  const [views, anxietyAll, feedbackAll] = await Promise.all([getViews(), getAnxiety(), getFeedback()]);
  if (!ctx.isCurrent()) return;
  const anxiety = anxietyAll.filter(a => a.situation === situation).sort((a, b) => a.at - b.at);
  const lastAnx = anxiety[anxiety.length - 1];
  let fb = feedbackAll.find(f => f.situation === situation);
  const viewOf = id => views[id] || { watch: 0, play: 0 };
  const totals = list.reduce((acc, it) => { const v = viewOf(it.id); acc.w += v.watch; acc.p += v.play; return acc; }, { w: 0, p: 0 });
  const beforeList = () => anxiety.map(a => a.value).slice(-5).join(' → ');

  // Карточка результата перерисовывается на месте: форма отзыва и прокрутка не сбрасываются.
  const resultHTML = () => {
    const has = totals.w + totals.p > 0 || anxiety.length || fb;
    return `
        <section class="card result" id="result">
          <h2 class="h3">${icon('star', 18)} ${t('sum_title')}</h2>
          ${has ? `
            <ul class="result-list">
              <li>${t('sum_views', { n: totals.w + totals.p, w: totals.w, p: totals.p })}</li>
              ${beforeList() ? `<li>${t('sum_before', { list: beforeList() })}</li>` : ''}
              ${fb?.anxiety ? `<li>${t('sum_after', { v: fb.anxiety })}</li>` : ''}
              ${fb ? `<li>${t('sum_result', { r: t('fb_' + fb.result) })}</li>` : ''}
            </ul>
            <button class="btn" id="copy-result">${icon('next', 18)} ${t('sum_copy')}</button>
            <p class="muted small">${t('sum_copy_hint')}</p>` : `<p class="muted small">${t('sum_empty')}</p>`}
        </section>`;
  };
  const profile = state.profile;
  const stale = list.length && list.some(x => (x.profileAt || 0) < (profile.updatedAt || 0));
  const anyVoice = voices.some(v => v.n > 0);
  const noTts = !canSynthesize(lang) && !(profile.aiVoice !== false && (await aiVoiceAvailable()));
  const aiTried = list[0]?.aiTried;

  root.innerHTML = `
    ${topbar({ back: '#/', title: tr(sit.title) })}
    <main class="wrap" id="main">
      ${!list.length ? `
        <section class="card intro">
          <p>${t('st_empty')}</p>
          <p class="with-icon muted small">${icon('sparkle', 16)}<span>${t('st_ai_on')}</span></p>
          <button class="btn primary wide" id="create">${icon('sparkle', 18)} ${t('st_create')}</button>
        </section>` : `
        ${stale ? `<p class="notice warn">${t('st_stale')}</p>` : ''}
        <p class="notice">${icon('eye', 18)} <span>${t('st_preview')}</span></p>
        <div class="story-list">
          ${list.map((item, i) => {
            const story = resolveStory(item.template, profile);
            const v = voices[i];
            return `
            <article class="story">
              <header class="story-head">
                <h2 class="story-title">${esc(tr(VARIANTS[item.variant] || story.title))}</h2>
                ${item.ai ? `<span class="badge ai">${icon('sparkle', 14)} ${t('st_ai_badge')}</span>` : ''}
              </header>
              ${miniPlan(story.steps)}
              <p class="story-meta">${t('st_steps', { n: story.steps.length })}<span class="dot-sep"></span>${t('st_voice_n', { n: v.n, m: v.m })}<span class="dot-sep"></span>${t('st_views', { n: viewOf(item.id).watch + viewOf(item.id).play })}</p>
              ${item.aiError ? `<p class="story-warn">${t('st_ai_failed')}</p>` : ''}
              <div class="story-actions">
                <a class="btn primary" href="#/play/${situation}/${item.variant}?mode=watch">${icon('eye', 18)} ${t('st_watch')}</a>
                <a class="btn sun" href="#/play/${situation}/${item.variant}?mode=play">${icon('gamepad', 18)} ${t('st_play')}</a>
                <a class="btn ghost" href="#/voice/${situation}/${item.variant}">${icon('mic', 18)} ${t('st_voice')}</a>
              </div>
              <a class="link print-link" href="#/print/${situation}/${item.variant}">${icon('card', 16)} ${t('st_print')}</a>
            </article>`;
          }).join('')}
        </div>
        <p class="muted small">${t('st_hint')}</p>
        ${noTts ? `<p class="notice">${icon('speaker', 18)} <span>${t('st_no_tts', { lang: t('st_lang_' + lang) })}</span></p>` : ''}
        ${aiTried === false ? `<p class="muted small">${t('st_ai_off')}</p>` : ''}
        <button class="btn ghost wide" id="create">${icon('refresh', 18)} ${t('st_recreate')}</button>

        <section class="card anxiety">
          <h2 class="h3">${t('an_title', { what: t('an_what_' + situation) })}</h2>
          <p class="muted small">${t('an_hint')}</p>
          ${scale('an-scale', null)}
          ${lastAnx ? `<p class="muted small" id="an-last">${t('an_last', { v: lastAnx.value, date: esc(fmtDate(lastAnx.at, lang)) })}</p>` : '<p class="muted small" id="an-last"></p>'}
        </section>

        <section class="card feedback">
          <h2 class="h3">${t('fb_title')}</h2>
          <div class="chips" id="fb-result">${['calm', 'hard', 'fail'].map(r => `<button type="button" class="chip fb-${r}" data-r="${r}" aria-pressed="false">${t('fb_' + r)}</button>`).join('')}</div>
          <p class="label">${t('fb_anxiety', { where: t('fb_where_' + situation) })}</p>
          ${scale('fb-anx', null)}
          <label class="label" for="fb-note">${t('fb_note')}</label>
          <textarea class="input" id="fb-note" rows="2" maxlength="300"></textarea>
          <button class="btn primary" id="fb-save">${t('fb_save')}</button>
        </section>

        ${resultHTML()}`}
    </main>`;

  bindTopbar(root, ctx.rerender);
  const $ = s => root.querySelector(s);

  $('#create').addEventListener('click', async () => {
    if (list.length && anyVoice && !confirm(t('st_recreate_confirm'))) return;
    const main = $('#main');
    main.innerHTML = loader(t('st_creating'));
    try {
      const old = list;
      const fresh = await generate(situation, state.profile, stage => {
        if (stage === 'ai' && ctx.isCurrent()) main.innerHTML = loader(t('st_ai_working'));
      });
      await Promise.all(allVoiceKeys(old).map(k => deleteVoice(k).catch(() => {})));
      await saveStories(situation, fresh);
      if (fresh[0]?.aiTried && fresh.some(x => x.aiError)) toast(t('st_ai_failed'), 4200);
    } catch {
      toast(t('error_generic'));
    }
    if (ctx.isCurrent()) ctx.rerender();
  });

  const refreshResult = () => {
    const el = root.querySelector('#result');
    if (!el) return;
    el.outerHTML = resultHTML();
    bindCopy();
  };

  // Тревога до события
  root.querySelectorAll('#an-scale .scale-btn').forEach(b => b.addEventListener('click', async () => {
    const v = Number(b.dataset.v);
    await addAnxiety(situation, v);
    anxiety.push({ situation, value: v, at: Date.now() });
    root.querySelectorAll('#an-scale .scale-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const last = root.querySelector('#an-last');
    if (last) last.textContent = t('an_last', { v, date: fmtDate(Date.now(), lang) });
    toast(t('an_saved'));
    refreshResult();
  }));

  let fbAnx = null;
  root.querySelectorAll('#fb-anx .scale-btn').forEach(b => b.addEventListener('click', () => {
    fbAnx = Number(b.dataset.v);
    root.querySelectorAll('#fb-anx .scale-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  }));

  // Результат без имени — родитель может отправить его в чат или в анкету пилота.
  const bindCopy = () => $('#copy-result')?.addEventListener('click', async () => {
    const parts = [
      'Qadam',
      tr(sit.title),
      profile.age ? t('rep_age', { n: profile.age }) : null,
      profile.speech ? t('rep_speech', { s: t('speech_' + profile.speech) }) : null,
      t('sum_views', { n: totals.w + totals.p, w: totals.w, p: totals.p }),
      beforeList() ? t('sum_before', { list: beforeList() }) : null,
      fb?.anxiety ? t('sum_after', { v: fb.anxiety }) : null,
      fb ? t('sum_result', { r: t('fb_' + fb.result) }) : null
    ].filter(Boolean);
    const text = parts.join(' · ');
    // На телефоне — системное меню «Поделиться» (WhatsApp, Telegram, почта), на компьютере — копия в буфер.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    toast((await copyText(text)) ? t('sum_copied') : t('error_generic'), 4000);
  });
  bindCopy();

  let result = null;
  root.querySelectorAll('#fb-result .chip').forEach(b => b.addEventListener('click', () => {
    result = b.dataset.r;
    root.querySelectorAll('#fb-result .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  }));
  $('#fb-save')?.addEventListener('click', async () => {
    if (!result) { toast(t('fb_pick')); return; }
    const item = { situation, result, anxiety: fbAnx, before: anxiety[0]?.value ?? null, note: $('#fb-note').value.trim().slice(0, 300) };
    await addFeedback(item);
    fb = { ...item, at: Date.now() };
    toast(t('fb_saved'));
    // Форму очищаем, результат обновляем на месте.
    result = null; fbAnx = null;
    root.querySelectorAll('#fb-result .chip, #fb-anx .scale-btn').forEach(x => x.setAttribute('aria-pressed', 'false'));
    $('#fb-note').value = '';
    refreshResult();
    root.querySelector('#result')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}
