// Сгенерированные персонажи (WebP с прозрачным фоном).
// Начало координат — между ступнями, как у SVG-фигур. Рост задаётся в единицах сцены до масштаба 0.85.

// Ширина к высоте у каждой картинки (после обрезки по фигуре).
const RATIO = {
  mom: 0.2867,
  teacher_f: 0.2833,
  teacher_m: 0.325,
  doctor_f: 0.33,
  doctor_m: 0.3117,
  nurse: 0.29,
  boy_1: 0.3295,
  boy_2: 0.3091,
  boy_3: 0.3114,
  boy_4: 0.3227,
  girl_1: 0.3182,
  girl_2: 0.3273,
  girl_3: 0.3045,
  girl_4: 0.325
};

export const ADULT_H = 210; // чуть выше нарисованных взрослых: фигуры на картинках стройнее
export const KID_H = 150;   // примерно 0,7 роста взрослого
export const HEROES = ['boy_1', 'boy_2', 'boy_3', 'boy_4', 'girl_1', 'girl_2', 'girl_3', 'girl_4'];

const url = id => new URL(`../img/people/${id}.webp`, import.meta.url).href;
export const hasPerson = id => Object.prototype.hasOwnProperty.call(RATIO, id);
export const PEOPLE_ART = Object.keys(RATIO).map(url);

export function personImage(id, h) {
  const w = +(h * RATIO[id]).toFixed(1);
  return `<ellipse cx="0" cy="-1" rx="${(w * 0.42).toFixed(1)}" ry="5" fill="#000" opacity=".1"/>` +
    `<image href="${url(id)}" x="${-w / 2}" y="${-h + 2}" width="${w}" height="${h}"/>`;
}
