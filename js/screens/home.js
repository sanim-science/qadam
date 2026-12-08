// Главный экран. Без профиля — что это и как начать. С профилем — две ситуации и отметки родителя.
import { t, tr, getLang } from '../i18n.js';
import { SCENES, SITUATIONS, icon, sceneBackground, sceneFront } from '../scenes.js';
import { childSVG, adultSVG, avatarPreview, DEFAULT_AVATAR } from '../avatar.js';
import { state, getStories, getFeedback, saveProfile, demoProfile } from '../state.js';
import { esc, fmtDate, toast } from '../ui.js';
import { topbar, bindTopbar, go, APP_VERSION } from './common.js';

const THUMB_SCENE = { school: 'school_entrance', doctor: 'clinic_reception' };

function sceneThumb(sceneId, extra = '') {
  return `<svg viewBox="0 0 400 300" aria-hidden="true">${sceneBackground(sceneId)}${extra}${sceneFront(sceneId)}</svg>`;
}

// Герой первого экрана: настоящая сцена из приложения и план дня под ней.
function heroStage() {
  const sc = SCENES.classroom;
  const [tx, ty] = sc.npcs.teacher;
  const [kx, ky] = sc.spots.desk;
  const lang = getLang();
  const hello = lang === 'kk' ? 'Сәлеметсіз бе!' : 'Здравствуйте!';
  return `
    <figure class="hero-stage">
      <svg viewBox="0 0 400 300" role="img" aria-label="${esc(tr(sc.title))}">
        ${sceneBackground('classroom')}
        <g transform="translate(${tx} ${ty}) scale(.85)">${adultSVG('teacher_f')}</g>
        <g class="hero-kid" transform="translate(${kx} ${ky}) scale(.85)">${childSVG(DEFAULT_AVATAR, { backpack: true })}</g>
        <g class="bubble">
          <rect x="262" y="104" width="122" height="34" rx="12" fill="#fff" stroke="#2E7D74" stroke-width="2"/>
          <path d="M310 137 l6 12 l8 -12 z" fill="#fff" stroke="#2E7D74" stroke-width="2" stroke-linejoin="round"/>
          <rect x="308" y="133" width="18" height="5" fill="#fff"/>
          <text x="323" y="126" text-anchor="middle" font-size="12.5" font-weight="800" fill="#1F2F3A" font-family="Nunito, system-ui, sans-serif">${esc(hello)}</text>
        </g>
      </svg>
      <ol class="plan hero-plan" aria-hidden="true">
        ${['door', 'hanger', 'desk', 'bell', 'plate', 'home'].map((n, i) => `<li class="${i < 2 ? 'done' : i === 2 ? 'current' : ''}">${icon(n, 20)}</li>`).join('')}
      </ol>
    </figure>`;
}

export async function render(root, ctx) {
  const p = state.profile;
  if (!p) {
    if (!ctx.isCurrent()) return;
    root.innerHTML = `
      ${topbar()}
      <main class="wrap home-empty">
        ${heroStage()}
        <h1 class="display">${t('home_empty_title')}</h1>
        <p class="lead">${t('home_empty_text')}</p>
        <a class="btn primary wide" href="#/profile">${t('home_start')}</a>
        <button class="btn ghost wide" id="demo">${icon('sparkle', 18)} ${t('pf_demo')}</button>
        <p class="fine">${t('home_demo_hint')}</p>
        <p class="privacy">${icon('leaf', 18)}<span>${t('privacy_note')}</span></p>
      <p class="version">Qadam ${APP_VERSION}</p>
        <p class="version">Qadam ${APP_VERSION}</p>
      </main>`;
    bindTopbar(root, ctx.rerender);
    root.querySelector('#demo').addEventListener('click', async () => {
      await saveProfile(demoProfile());
      toast(t('pf_saved'));
      ctx.rerender();
    });
    return;
  }

  const [school, doctor, feedback] = await Promise.all([getStories('school'), getStories('doctor'), getFeedback()]);
  if (!ctx.isCurrent()) return;
  const counts = { school: school.length, doctor: doctor.length };
  const lang = getLang();

  root.innerHTML = `
    ${topbar()}
    <main class="wrap">
      <section class="kid-row">
        <div class="kid-face">${avatarPreview(p.avatar, 76)}</div>
        <div>
          <p class="kid-name">${esc(p.name)}</p>
          <a class="link" href="#/profile">${t('home_edit')}</a>
        </div>
      </section>

      <h2 class="h2">${t('home_hello')}</h2>
      <div class="situations">
        ${Object.entries(SITUATIONS).map(([key, s]) => `
          <a class="situation" href="#/stories/${key}">
            <div class="thumb">${sceneThumb(THUMB_SCENE[key])}</div>
            <div class="sit-body">
              <span class="sit-title">${esc(tr(s.title))}</span>
              <span class="sit-meta">${counts[key] ? t('home_stories_n', { n: counts[key] }) : t('home_no_stories')}</span>
            </div>
            <span class="chev">${icon('next', 20)}</span>
          </a>`).join('')}
      </div>

      <section class="parent">
        <h2 class="h2">${t('home_feedback_title')}</h2>
        ${feedback.length ? `<ul class="fb-list">${feedback.slice(0, 6).map(f => `
          <li>
            <span class="fb-chip ${esc(f.result)}">${t('fb_' + f.result)}</span>
            <span class="fb-what">${esc(tr(SITUATIONS[f.situation]?.title))}</span>
            ${f.anxiety && f.before ? `<span class="fb-chip change">${t('fb_change', { a: f.before, b: f.anxiety })}</span>` : f.anxiety ? `<span class="fb-chip change">${f.anxiety}/5</span>` : ''}
            <span class="fb-date">${esc(fmtDate(f.at, lang))}</span>
            ${f.note ? `<p class="fb-note">${esc(f.note)}</p>` : ''}
          </li>`).join('')}</ul>` : `<p class="muted">${t('home_feedback_empty')}</p>`}
      </section>

      <p class="privacy">${icon('leaf', 18)}<span>${t('privacy_note')}</span></p>
      <p class="version">Qadam ${APP_VERSION}</p>
    </main>`;
  bindTopbar(root, ctx.rerender);
}

export { go };
