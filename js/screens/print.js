// Печать плана истории карточками: родитель вырезает их и показывает по одной перед каждым шагом.
import { t, tr, getLang } from '../i18n.js';
import { SCENES, SITUATIONS, icon, sceneBackground } from '../scenes.js';
import { VARIANTS, CALMERS } from '../library.js';
import { resolveStory } from '../generator.js';
import { state, getStories, getPhoto } from '../state.js';
import { esc } from '../ui.js';
import { childSVG, adultSVG } from '../avatar.js';
import { topbar, bindTopbar, stepIcon, go } from './common.js';

export async function render(root, ctx) {
  const { situation, variant } = ctx.params;
  const list = await getStories(situation);
  const item = list.find(x => x.variant === variant);
  if (!item) { go(`#/stories/${situation}`); return; }
  const story = resolveStory(item.template, state.profile);
  const lang = getLang();
  // Если родитель загрузил фото настоящего места, на карточке будет оно.
  const photos = {};
  await Promise.all([...new Set(story.steps.map(s => s.scene))].map(async id => {
    const p = await getPhoto(id).catch(() => null);
    if (p) photos[id] = p;
  }));
  if (!ctx.isCurrent()) return;

  // На карточке — та же сцена, что в истории: герой на своём месте и взрослые рядом.
  const g = { teacher: state.profile.teacherGender === 'm' ? 'teacher_m' : 'teacher_f', doctor: state.profile.doctorGender === 'm' ? 'doctor_m' : 'doctor_f', nurse: 'nurse', mom: 'mom' };
  const people = s => {
    const sc = SCENES[s.scene];
    const npcs = (s.npcs || []).filter(k => sc.npcs?.[k]).map(k => {
      const [x, y] = sc.npcs[k];
      return `<g transform="translate(${x} ${y}) scale(.85)">${adultSVG(g[k] || 'mom')}</g>`;
    }).join('');
    const [kx, ky] = sc.spots[s.at] || Object.values(sc.spots)[0];
    return `${npcs}<g transform="translate(${kx} ${ky}) scale(.85)">${childSVG(state.profile.avatar)}</g>`;
  };

  const card = (s, i) => {
    const calm = s.calm && CALMERS[s.calm];
    const pic = calm
      ? `<div class="pc-calm">${icon(calm.icon, 64)}</div>`
      : photos[s.scene]
        ? `<img class="pc-photo" src="${photos[s.scene]}" alt="">`
        : `<svg viewBox="0 0 400 300" aria-hidden="true">${sceneBackground(s.scene)}${people(s)}</svg>`;
    return `
      <article class="pcard">
        <div class="pc-pic">${pic}<span class="pc-num">${i + 1}</span></div>
        <p class="pc-title">${icon(stepIcon(s), 18)}<span>${esc(calm ? tr(calm.short, lang) : tr(SCENES[s.scene]?.title, lang))}</span></p>
        <p class="pc-text">${esc(tr(s.text, lang))}</p>
      </article>`;
  };

  root.innerHTML = `
    ${topbar({ back: `#/stories/${situation}`, title: t('pr_title') })}
    <main class="wrap print-page">
      <div class="no-print">
        <p class="muted">${t('pr_hint')}</p>
        <button class="btn primary wide" id="print">${icon('card', 18)} ${t('pr_print')}</button>
      </div>
      <h1 class="print-head">${esc(state.profile.name)}: ${esc(tr(SITUATIONS[situation].title, lang))}, ${esc(tr(VARIANTS[variant], lang).toLowerCase())}</h1>
      <div class="print-grid">${story.steps.map(card).join('')}</div>
    </main>`;
  bindTopbar(root, ctx.rerender);
  root.querySelector('#print').addEventListener('click', () => window.print());
}
