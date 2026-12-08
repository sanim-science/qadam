// Анкета ребёнка: имя, речь, герой, трудности, что успокаивает, интересы, люди и фото мест.
import { t, tr } from '../i18n.js';
import { SCENES, SITUATIONS, PHOTO_SCENES, icon } from '../scenes.js';
import { avatarPreview, SKINS, HAIR_COLORS, HAIRS, CLOTHES, DEFAULT_AVATAR } from '../avatar.js';
import { HEROES, personImage, KID_H } from '../people.js';
import { state, emptyProfile, demoProfile, saveProfile, getPhoto, savePhoto, deletePhoto, getStories, wipeAll } from '../state.js';
import { esc, toast, resizeImage } from '../ui.js';
import { topbar, bindTopbar, allVoiceKeys, go } from './common.js';

const FEARS = ['noise', 'bell', 'crowd', 'strangers', 'waiting', 'touch', 'injection', 'change'];
const CALM = ['headphones', 'breathe', 'toy', 'break_card', 'squeeze'];
const INTERESTS = ['cars', 'dinosaurs', 'drawing', 'music', 'animals', 'space', 'ball', 'trains'];
const AGES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// Черновик анкеты живёт между перерисовками (например, при смене языка).
let draft = null;

const chip = (group, value, label, on, extra = '') =>
  `<button type="button" class="chip" data-group="${group}" data-value="${value}" aria-pressed="${on}">${extra}${esc(label)}</button>`;

const swatch = (field, value, color, on, label) =>
  `<button type="button" class="swatch" data-av="${field}" data-value="${value}" aria-pressed="${on}" aria-label="${esc(label)}" style="--c:${color}"></button>`;

export async function render(root, ctx) {
  if (!draft) draft = structuredClone(state.profile || emptyProfile());
  draft.avatar = { ...DEFAULT_AVATAR, ...draft.avatar };
  const photos = Object.fromEntries(await Promise.all(PHOTO_SCENES.map(async id => [id, await getPhoto(id).catch(() => null)])));
  if (!ctx.isCurrent()) return;
  const a = draft.avatar;

  root.innerHTML = `
    ${topbar({ back: '#/', title: t('pf_title') })}
    <main class="wrap form">
      <section class="field-group avatar-builder">
        <h2 class="h3">${t('pf_avatar')}</h2>
        <p class="label">${t('av_pick')}</p>
        <div class="heroes">
          ${HEROES.map((h, i) => `<button type="button" class="hero-pick" data-hero="${h}" aria-pressed="${a.preset === h}" aria-label="${t('av_hero_n', { n: i + 1 })}">
            <svg viewBox="-28 -151 56 70" aria-hidden="true">${personImage(h, KID_H)}</svg></button>`).join('')}
          <button type="button" class="hero-pick custom" data-hero="" aria-pressed="${!a.preset}">${icon('sparkle', 20)}<span>${t('av_custom')}</span></button>
        </div>
        <div class="av-layout ${a.preset ? 'hidden' : ''}" id="av-layout">
          <div class="av-preview" id="av-preview">${avatarPreview(a, 150)}</div>
          <div class="av-controls">
            <p class="label">${t('av_skin')}</p>
            <div class="swatches">${SKINS.map((c, i) => swatch('skin', i, c, a.skin === i, t('av_skin') + ' ' + (i + 1))).join('')}</div>
            <p class="label">${t('av_hair')}</p>
            <div class="chips small">${HAIRS.map(h => `<button type="button" class="chip" data-av="hair" data-value="${h}" aria-pressed="${a.hair === h}">${t('hair_' + h)}</button>`).join('')}</div>
            <p class="label">${t('av_hair_color')}</p>
            <div class="swatches">${HAIR_COLORS.map((c, i) => swatch('hairColor', i, c, a.hairColor === i, t('av_hair_color') + ' ' + (i + 1))).join('')}</div>
            <p class="label">${t('av_top')}</p>
            <div class="swatches">${CLOTHES.map(c => swatch('top', c, c, a.top === c, t('av_top'))).join('')}</div>
            <p class="label">${t('av_backpack')}</p>
            <div class="swatches">${CLOTHES.map(c => swatch('backpack', c, c, a.backpack === c, t('av_backpack'))).join('')}</div>
            <label class="check"><input type="checkbox" id="glasses" ${a.glasses ? 'checked' : ''}> <span>${t('av_glasses')}</span></label>
          </div>
        </div>
      </section>

      <section class="field-group">
        <label class="label" for="name">${t('pf_name')}</label>
        <input class="input" id="name" maxlength="40" autocomplete="off" value="${esc(draft.name)}">
        <label class="label" for="age">${t('pf_age')}</label>
        <select class="input" id="age">
          <option value=""></option>
          ${AGES.map(n => `<option value="${n}" ${Number(draft.age) === n ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
        <p class="label">${t('pf_speech')}</p>
        <div class="chips" data-single="speech">${['phrases', 'words', 'none'].map(v => chip('speech', v, t('speech_' + v), draft.speech === v)).join('')}</div>
      </section>

      <section class="field-group">
        <p class="label">${t('pf_fears')}</p>
        <div class="chips">${FEARS.map(v => chip('fears', v, t('fear_' + v), draft.fears.includes(v))).join('')}</div>
        <p class="label">${t('pf_calmers')}</p>
        <div class="chips ordered" id="calmers">${CALM.map(v => {
          const n = draft.calmers.indexOf(v);
          return chip('calmers', v, t('calm_' + v), n >= 0, `<span class="order">${n >= 0 ? n + 1 : ''}</span>`);
        }).join('')}</div>
        <p class="label">${t('pf_interests')}</p>
        <div class="chips">${INTERESTS.map(v => chip('interests', v, t('int_' + v), draft.interests.includes(v))).join('')}</div>
      </section>

      <section class="field-group">
        <h2 class="h3">${t('pf_voice')}</h2>
        <label class="check"><input type="checkbox" id="ai-voice" ${draft.aiVoice !== false ? 'checked' : ''}> <span>${t('pf_ai_voice')}</span></label>
        <p class="muted small">${t('pf_ai_voice_hint')}</p>
      </section>

      <section class="field-group">
        <h2 class="h3">${t('pf_people')}</h2>
        <label class="label" for="teacher">${t('pf_teacher')}</label>
        <div class="row">
          <input class="input" id="teacher" maxlength="40" autocomplete="off" value="${esc(draft.teacherName)}">
          <div class="seg small" data-single="teacherGender">${['f', 'm'].map(g => chip('teacherGender', g, t('g_' + g), draft.teacherGender === g)).join('')}</div>
        </div>
        <label class="label" for="doctor">${t('pf_doctor')}</label>
        <div class="row">
          <input class="input" id="doctor" maxlength="40" autocomplete="off" value="${esc(draft.doctorName)}">
          <div class="seg small" data-single="doctorGender">${['f', 'm'].map(g => chip('doctorGender', g, t('g_' + g), draft.doctorGender === g)).join('')}</div>
        </div>
      </section>

      <section class="field-group">
        <h2 class="h3">${t('pf_photos')}</h2>
        <p class="muted">${t('pf_photos_hint')}</p>
        <div class="photo-grid">${PHOTO_SCENES.map(id => `
          <div class="photo-tile" data-scene="${id}">
            <div class="photo-box">${photos[id] ? `<img src="${photos[id]}" alt="">` : icon(SCENES[id].icon, 34)}</div>
            <p class="photo-name">${esc(tr(SCENES[id].title))}<small>${esc(tr(SITUATIONS[SCENES[id].situation]?.title))}</small></p>
            <label class="btn small">${icon('sparkle', 16)} ${t('pf_photo_add')}<input type="file" accept="image/*" hidden data-photo="${id}"></label>
            ${photos[id] ? `<button type="button" class="btn small ghost" data-unphoto="${id}">${t('pf_photo_remove')}</button>` : ''}
          </div>`).join('')}</div>
      </section>

      <div class="sticky-actions">
        <button class="btn primary wide" id="save">${icon('check', 18)} ${t('pf_save')}</button>
      </div>
      ${state.profile ? `<button class="btn danger-ghost wide" id="wipe">${icon('trash', 18)} ${t('pf_delete')}</button>` : `<button class="btn ghost wide" id="demo">${icon('sparkle', 18)} ${t('pf_demo')}</button>`}
    </main>`;

  bindTopbar(root, ctx.rerender);
  const $ = s => root.querySelector(s);
  const refreshAvatar = () => { $('#av-preview').innerHTML = avatarPreview(draft.avatar, 150); };
  const readText = () => {
    draft.name = $('#name').value.trim();
    draft.age = $('#age').value ? Number($('#age').value) : '';
    draft.teacherName = $('#teacher').value.trim();
    draft.doctorName = $('#doctor').value.trim();
  };
  ['#name', '#age', '#teacher', '#doctor'].forEach(s => $(s).addEventListener('input', readText));

  // Герой
  root.querySelectorAll('[data-av]').forEach(b => b.addEventListener('click', () => {
    const field = b.dataset.av;
    const raw = b.dataset.value;
    draft.avatar[field] = field === 'skin' || field === 'hairColor' ? Number(raw) : raw;
    root.querySelectorAll(`[data-av="${field}"]`).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    refreshAvatar();
  }));
  $('#glasses').addEventListener('change', e => { draft.avatar.glasses = e.target.checked; refreshAvatar(); });
  $('#ai-voice').addEventListener('change', e => { draft.aiVoice = e.target.checked; });
  root.querySelectorAll('.hero-pick').forEach(b => b.addEventListener('click', () => {
    draft.avatar.preset = b.dataset.hero || null;
    root.querySelectorAll('.hero-pick').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('#av-layout').classList.toggle('hidden', !!draft.avatar.preset);
    refreshAvatar();
  }));

  // Чипы
  root.querySelectorAll('.chip[data-group]').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.group;
    const v = b.dataset.value;
    if (['speech', 'teacherGender', 'doctorGender'].includes(g)) {
      draft[g] = v;
      root.querySelectorAll(`.chip[data-group="${g}"]`).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      return;
    }
    const list = draft[g];
    const i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1); else list.push(v);
    if (g === 'calmers') {
      root.querySelectorAll('.chip[data-group="calmers"]').forEach(x => {
        const n = list.indexOf(x.dataset.value);
        x.setAttribute('aria-pressed', String(n >= 0));
        x.querySelector('.order').textContent = n >= 0 ? n + 1 : '';
      });
    } else b.setAttribute('aria-pressed', String(i < 0));
  }));

  // Фото мест
  root.querySelectorAll('[data-photo]').forEach(inp => inp.addEventListener('change', async () => {
    const file = inp.files?.[0];
    if (!file) return;
    try {
      readText();
      await savePhoto(inp.dataset.photo, await resizeImage(file));
      ctx.rerender();
    } catch { toast(t('error_generic')); }
  }));
  root.querySelectorAll('[data-unphoto]').forEach(b => b.addEventListener('click', async () => {
    readText();
    await deletePhoto(b.dataset.unphoto);
    ctx.rerender();
  }));

  $('#save').addEventListener('click', async () => {
    readText();
    if (!draft.name) { toast(t('pf_need_name')); $('#name').focus(); return; }
    await saveProfile(draft);
    draft = null;
    toast(t('pf_saved'));
    go('#/');
  });

  $('#demo')?.addEventListener('click', () => {
    draft = demoProfile();
    ctx.rerender();
  });

  $('#wipe')?.addEventListener('click', async () => {
    if (!confirm(t('pf_delete_confirm'))) return;
    const stories = [...await getStories('school'), ...await getStories('doctor')];
    await wipeAll(PHOTO_SCENES, allVoiceKeys(stories));
    draft = null;
    go('#/');
  });

  return () => { if (!location.hash.startsWith('#/profile')) draft = null; };
}
