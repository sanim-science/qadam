// Экран плеера: загружает историю и фото мест, запускает плеер в режиме «смотреть» или «играть».
import { getLang } from '../i18n.js';
import { PHOTO_SCENES } from '../scenes.js';
import { resolveStory } from '../generator.js';
import { createPlayer } from '../player.js';
import { warmVoices } from '../audio.js';
import { state, getStories, getPhoto, addView } from '../state.js';
import { prefersReducedMotion } from '../ui.js';
import { go } from './common.js';

export async function render(root, ctx) {
  const { situation, variant } = ctx.params;
  const list = await getStories(situation);
  const item = list.find(x => x.variant === variant);
  if (!item) { go(`#/stories/${situation}`); return; }
  const story = resolveStory(item.template, state.profile);
  const used = new Set(story.steps.map(s => s.scene));
  const photos = {};
  await Promise.all(PHOTO_SCENES.filter(id => used.has(id)).map(async id => {
    const p = await getPhoto(id).catch(() => null);
    if (p) photos[id] = p;
  }));
  await warmVoices();
  if (!ctx.isCurrent()) return;

  document.body.classList.add('playing');
  const stop = createPlayer(root, {
    story,
    profile: state.profile,
    photos,
    mode: ctx.query.mode === 'play' ? 'play' : 'watch',
    calm: prefersReducedMotion(),
    lang: getLang(),
    onExit: () => go(`#/stories/${situation}`),
    onFinish: mode => addView(story.id, mode)
  });
  return () => {
    stop();
    document.body.classList.remove('playing');
  };
}
