// Данные на устройстве: профиль, истории, фото мест, записи голоса, отметки «как прошло».
import { idbGet, idbSet, idbDel } from './db.js';
import { DEFAULT_AVATAR } from './avatar.js';

export const state = { profile: null };

export function emptyProfile() {
  return {
    name: '', age: '', speech: 'phrases',
    avatar: { ...DEFAULT_AVATAR },
    fears: [], calmers: ['breathe'], interests: [],
    teacherName: '', teacherGender: 'f', doctorName: '', doctorGender: 'f',
    updatedAt: 0
  };
}

export function demoProfile() {
  return {
    ...emptyProfile(),
    name: 'Әлихан', age: 7, speech: 'words',
    avatar: { preset: 'boy_1', skin: 1, hair: 'short', hairColor: 0, top: '#3A6EA5', bottom: '#2F3E4E', backpack: '#E8B04B', glasses: false },
    fears: ['bell', 'crowd', 'injection'], calmers: ['headphones', 'breathe'], interests: ['cars'],
    teacherName: 'Айгүл апай', teacherGender: 'f', doctorName: '', doctorGender: 'f'
  };
}

export async function loadState() {
  try { state.profile = (await idbGet('profile')) || null; } catch { state.profile = null; }
  return state;
}

export async function saveProfile(p) {
  state.profile = { ...p, updatedAt: Date.now() };
  await idbSet('profile', state.profile);
}

// Истории по ситуации: [{ ...готовая история, template, ai, createdAt }]
export const getStories = situation => idbGet(`stories:${situation}`).then(x => x || []);
export const saveStories = (situation, list) => idbSet(`stories:${situation}`, list);

export const getPhoto = sceneId => idbGet(`photo:${sceneId}`);
export const savePhoto = (sceneId, dataUrl) => idbSet(`photo:${sceneId}`, dataUrl);
export const deletePhoto = sceneId => idbDel(`photo:${sceneId}`);

// Голос мамы: отдельная запись на каждую фразу и язык.
export const voiceKey = (storyId, stepId, part, lang) => `voice:${storyId}:${stepId}:${part}:${lang}`;
export const getVoice = key => idbGet(key);
export const saveVoice = (key, blob) => idbSet(key, blob);
export const deleteVoice = key => idbDel(key);

export const getFeedback = () => idbGet('feedback').then(x => x || []);
export async function addFeedback(item) {
  const list = await getFeedback();
  list.unshift({ ...item, at: Date.now() });
  await idbSet('feedback', list.slice(0, 50));
}

// Просмотры: сколько раз историю досмотрели до конца, в каком режиме и когда последний раз.
export const getViews = () => idbGet('views').then(x => x || {});
export async function addView(storyId, mode) {
  const all = await getViews();
  const v = all[storyId] || { watch: 0, play: 0, last: 0 };
  v[mode === 'play' ? 'play' : 'watch'] += 1;
  v.last = Date.now();
  all[storyId] = v;
  await idbSet('views', all);
}

// Тревога перед событием: родитель отмечает 1–5, сколько угодно раз до события.
export const getAnxiety = () => idbGet('anxiety').then(x => x || []);
export async function addAnxiety(situation, value) {
  const list = await getAnxiety();
  list.push({ situation, value, at: Date.now() });
  await idbSet('anxiety', list.slice(-200));
}

export async function wipeAll(sceneIds, voiceKeys = []) {
  await idbDel('views');
  await idbDel('anxiety');
  await idbDel('profile');
  await idbDel('stories:school');
  await idbDel('stories:doctor');
  await idbDel('feedback');
  await Promise.all(sceneIds.map(id => idbDel(`photo:${id}`)));
  await Promise.all(voiceKeys.map(k => idbDel(k)));
  state.profile = null;
}
