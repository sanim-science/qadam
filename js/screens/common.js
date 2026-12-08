// Общие части экранов: верхняя панель, знак приложения, мини-план истории, фразы для озвучки.
import { t, tr, getLang, setLang } from '../i18n.js';
import { icon, SCENES } from '../scenes.js';
import { CALMERS } from '../library.js';
import { esc } from '../ui.js';
import { voiceKey } from '../state.js';

// Знак: три шага по возрастанию, последний — жёлтый.
export function logo(size = 30) {
  return `<svg class="logo" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#2E7D74"/>
    <rect x="6" y="18" width="6" height="7" rx="2.2" fill="#DDEFEC"/>
    <rect x="13" y="13" width="6" height="12" rx="2.2" fill="#DDEFEC"/>
    <rect x="20" y="7" width="6" height="18" rx="2.2" fill="#F4C152"/>
  </svg>`;
}

export function topbar({ back = null, title = '' } = {}) {
  const l = getLang();
  return `
    <header class="topbar">
      ${back
        ? `<a class="icon-btn" href="${back}" aria-label="${t('back')}">${icon('back')}</a>`
        : `<a class="brand" href="#/" aria-label="Qadam">${logo()}<span>Qadam</span></a>`}
      ${title ? `<h1 class="top-title">${esc(title)}</h1>` : '<span class="spacer"></span>'}
      <div class="lang" role="group" aria-label="Тіл / Язык">
        <button type="button" data-lang="kk" aria-pressed="${l === 'kk'}">${t('lang_kk')}</button>
        <button type="button" data-lang="ru" aria-pressed="${l === 'ru'}">${t('lang_ru')}</button>
      </div>
    </header>`;
}

export function bindTopbar(root, rerender) {
  root.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.lang === getLang()) return;
    setLang(b.dataset.lang);
    rerender();
  }));
}

export const stepIcon = s => (s.calm ? (CALMERS[s.calm]?.icon || 'breathe') : SCENES[s.scene]?.icon || 'star');

// Мини-план истории: те же значки, что ребёнок видит в плеере.
export function miniPlan(steps, lang = getLang()) {
  return `<ol class="mini-plan" aria-label="${steps.length}">${steps.map(s =>
    `<li title="${esc(tr(SCENES[s.scene]?.title, lang))}">${icon(stepIcon(s), 16)}</li>`).join('')}</ol>`;
}

// Все фразы истории, которые можно озвучить голосом мамы.
export function storyLines(story, lang = getLang()) {
  const out = [];
  for (const step of story.steps) {
    out.push({ step, part: 'text', text: tr(step.text, lang), key: voiceKey(story.id, step.id, 'text', lang) });
    if (step.say) out.push({ step, part: 'say', text: tr(step.say, lang), key: voiceKey(story.id, step.id, 'say', lang) });
    if (step.choice) out.push({ step, part: 'q', text: tr(step.choice.q, lang), key: voiceKey(story.id, step.id, 'q', lang) });
  }
  return out;
}

// Ключи записей на обоих языках — чтобы удалить их вместе с историями.
export function allVoiceKeys(stories) {
  return stories.flatMap(s => ['kk', 'ru'].flatMap(l => storyLines(s.template || s, l).map(x => x.key)));
}

export const go = hash => { location.hash = hash; };

// Номер версии внизу главной: по нему видно, дошло ли обновление до телефона.
export const APP_VERSION = '0.10';
