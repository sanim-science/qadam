// Нарисованные сцены (SVG 400×300) и точки, куда может пройти аватар.
// Стиль спокойный: пастельные цвета, без мелких деталей и резких контрастов.

const r = (x, y, w, h, fill, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const c = (x, y, rad, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${extra}/>`;
const t = (x, y, text, size = 11, fill = '#2E4A48', weight = 800) =>
  `<text x="${x}" y="${y}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle">${text}</text>`;

const FLOOR_WOOD = (y = 200) => `${r(0, y, 400, 300 - y, '#E8D3B2')}${[0, 1, 2, 3].map(i => `<path d="M0 ${y + 22 + i * 22} H400" stroke="#DCC39C" stroke-width="1.2"/>`).join('')}`;
const FLOOR_TILE = (y = 200) => `${r(0, y, 400, 300 - y, '#E4EBEC')}${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M${i * 57} ${y} L${i * 57 - 30} 300" stroke="#D3DCDE" stroke-width="1"/>`).join('')}<path d="M0 ${y + 40} H400 M0 ${y + 75} H400" stroke="#D3DCDE"/>`;
const WINDOW = (x, y, w = 70, h = 60) => `${r(x, y, w, h, '#FFFFFF', 6)}${r(x + 5, y + 5, w - 10, h - 10, '#D7ECF6', 3)}<path d="M${x + w / 2} ${y + 5} V${y + h - 5} M${x + 5} ${y + h / 2} H${x + w - 5}" stroke="#FFFFFF" stroke-width="4"/>`;
const PLANT = (x, y) => `${r(x - 12, y - 22, 24, 22, '#C98E64', 4)}${c(x - 9, y - 34, 11, '#8DBF7F')}${c(x + 8, y - 36, 12, '#7DB36F')}${c(x, y - 48, 12, '#94C786')}`;

export const SCENES = {
  // ——— Школа ———
  school_entrance: {
    situation: 'school', icon: 'door',
    title: { kk: 'Мектеп есігі', ru: 'Вход в школу' },
    spots: { start: [102, 272], door: [222, 258] },
    npcs: { mom: [36, 276] },
    photo: { x: 292, y: 18, w: 96, h: 72 },
    draw: () => `
      ${r(0, 0, 400, 300, '#CFE6F2')}
      ${c(60, 46, 16, '#FFFFFF')}${c(80, 40, 20, '#FFFFFF')}${c(100, 48, 14, '#FFFFFF')}
      ${r(110, 70, 240, 150, '#F2E3CF', 6)}
      ${r(100, 60, 260, 16, '#D9C3A6', 4)}
      ${r(196, 32, 68, 32, '#FFFFFF', 6)}${t(230, 53, 'МЕКТЕП', 13, '#2E7D74')}
      ${WINDOW(126, 92, 56, 48)}${WINDOW(278, 92, 56, 48)}${WINDOW(126, 152, 56, 48)}${WINDOW(278, 152, 56, 48)}
      ${r(198, 128, 64, 92, '#2E7D74', 6)}${r(230, 128, 2, 92, '#25665F')}${c(222, 176, 3, '#F4C152')}${c(240, 176, 3, '#F4C152')}
      ${r(0, 210, 400, 90, '#BFDDB0')}
      ${r(178, 212, 104, 10, '#D9D2C6')}${r(166, 222, 128, 10, '#E4DDD2')}
      <path d="M150 300 L190 232 H270 L310 300 Z" fill="#E9E3D8"/>
      ${c(38, 196, 26, '#94C786')}${c(20, 206, 18, '#7DB36F')}${r(34, 210, 6, 26, '#A9784F')}
      ${c(372, 200, 24, '#94C786')}${r(369, 212, 6, 24, '#A9784F')}`
  },
  cloakroom: {
    situation: 'school', icon: 'hanger',
    title: { kk: 'Киім ілетін орын', ru: 'Раздевалка' },
    spots: { start: [60, 272], hook: [262, 266] },
    npcs: {},
    draw: () => `
      ${r(0, 0, 400, 300, '#EAF1EE')}
      ${r(0, 190, 400, 10, '#D5E3DE')}
      ${FLOOR_TILE(200)}
      ${r(150, 58, 230, 8, '#B9C9C4', 3)}
      ${[0, 1, 2, 3, 4].map(i => {
        const x = 170 + i * 44;
        const colr = ['#C8553D', '#3A6EA5', '#E8B04B', '#5E9E5A', '#7A5C9E'][i];
        return `${c(x, 70, 4, '#8A9AA2')}${i === 2 ? '' : `<path d="M${x - 15} 78 Q${x} 70 ${x + 15} 78 L${x + 17} 140 H${x - 17} Z" fill="${colr}" opacity=".85"/>`}`;
      }).join('')}
      ${t(258, 160, '★', 14, '#E8B04B')}
      ${r(150, 168, 230, 14, '#C9A57E', 4)}${r(160, 182, 8, 20, '#A9784F')}${r(362, 182, 8, 20, '#A9784F')}
      ${r(24, 70, 90, 110, '#FFFFFF', 8)}${[0, 1, 2].map(i => r(32, 80 + i * 32, 74, 26, '#DDEFEC', 4)).join('')}`
  },
  classroom: {
    situation: 'school', icon: 'desk',
    title: { kk: 'Сынып', ru: 'Класс' },
    spots: { door: [40, 272], teacher: [168, 266], desk: [300, 276] },
    npcs: { teacher: [118, 262] },
    photo: { x: 300, y: 18, w: 88, h: 66 },
    draw: () => `
      ${r(0, 0, 400, 300, '#F5EDE1')}
      ${FLOOR_WOOD(200)}
      ${r(70, 40, 190, 104, '#3E6B5A', 6)}${r(66, 36, 198, 112, 'none', 8, 'stroke="#C9A57E" stroke-width="6"')}
      <path d="M92 70 H150 M92 92 H200 M92 114 H170" stroke="#E7F1EC" stroke-width="3" stroke-linecap="round" opacity=".8"/>
      ${t(214, 96, 'Сәлем!', 14, '#F4C152')}
      ${r(10, 120, 46, 80, '#C9A57E', 4)}${c(48, 162, 3, '#7C5A3A')}
      ${r(232, 170, 120, 10, '#C9A57E', 3)}${r(240, 180, 6, 34, '#A9784F')}${r(338, 180, 6, 34, '#A9784F')}
      ${r(266, 196, 34, 8, '#3A6EA5', 3)}${r(270, 204, 4, 22, '#7C8A92')}${r(292, 204, 4, 22, '#7C8A92')}
      ${r(96, 196, 70, 10, '#B88A5E', 3)}${r(102, 206, 6, 26, '#A9784F')}${r(154, 206, 6, 26, '#A9784F')}`
  },
  corridor: {
    situation: 'school', icon: 'bell',
    title: { kk: 'Дәліз, үзіліс', ru: 'Коридор, перемена' },
    spots: { start: [80, 272], quiet: [322, 270] },
    npcs: {},
    draw: () => `
      ${r(0, 0, 400, 300, '#EAF1EE')}
      ${r(0, 0, 400, 70, '#E1EBE7')}
      ${FLOOR_TILE(200)}
      ${WINDOW(40, 70, 64, 56)}${WINDOW(150, 70, 64, 56)}
      <g class="bell">${c(260, 54, 14, '#E8B04B')}${r(256, 66, 8, 6, '#C99A3C', 2)}${c(260, 74, 3, '#C99A3C')}</g>
      ${t(260, 98, 'қоңырау', 9, '#7C8A92', 700)}
      ${[[150, 196, '#C8553D'], [178, 192, '#5E9E5A'], [205, 197, '#3A6EA5']].map(([x, y, col]) =>
        `${c(x, y - 46, 9, '#E3B08A')}${r(x - 9, y - 38, 18, 28, col, 7)}${r(x - 7, y - 10, 6, 14, '#2F3E4E', 2)}${r(x + 1, y - 10, 6, 14, '#2F3E4E', 2)}`).join('')}
      ${r(286, 110, 106, 96, '#DDEFEC', 12)}${t(339, 130, 'тыныш бұрыш', 10, '#2E7D74')}
      ${r(296, 176, 64, 22, '#9FC9C2', 10)}${PLANT(378, 204)}`
  },
  toilet: {
    situation: 'school', icon: 'toilet',
    title: { kk: 'Дәретхана', ru: 'Туалет' },
    spots: { start: [70, 272], door: [262, 264] },
    npcs: {},
    draw: () => `
      ${r(0, 0, 400, 300, '#EAF1EE')}
      ${FLOOR_TILE(200)}
      ${r(226, 70, 78, 132, '#9FC9C2', 6)}${c(292, 140, 3, '#5B6B73')}
      ${r(238, 40, 54, 24, '#FFFFFF', 6)}
      ${c(254, 48, 4, '#3A6EA5')}${r(250, 53, 8, 9, '#3A6EA5', 2)}${c(276, 48, 4, '#C8553D')}<path d="M271 62 L276 53 L281 62 Z" fill="#C8553D"/>
      ${r(70, 120, 70, 14, '#FFFFFF', 7)}${r(98, 100, 6, 20, '#B9C9C4', 2)}${r(80, 134, 50, 30, '#F3F6F4', 6)}
      ${r(66, 50, 78, 50, '#DDEFF7', 6, 'stroke="#FFFFFF" stroke-width="4"')}`
  },
  canteen: {
    situation: 'school', icon: 'plate',
    title: { kk: 'Асхана', ru: 'Столовая' },
    spots: { start: [60, 272], table: [270, 274] },
    npcs: {},
    draw: () => `
      ${r(0, 0, 400, 300, '#F5EDE1')}
      ${FLOOR_TILE(200)}
      ${r(30, 60, 180, 70, '#FFFFFF', 8)}${r(40, 70, 160, 40, '#F2E3CF', 6)}${r(30, 128, 180, 12, '#C9A57E', 3)}
      ${c(80, 92, 10, '#E8B04B')}${c(120, 92, 10, '#5E9E5A')}${c(160, 92, 10, '#C8553D')}
      ${r(220, 176, 150, 12, '#C9A57E', 4)}${r(230, 188, 6, 34, '#A9784F')}${r(354, 188, 6, 34, '#A9784F')}
      <ellipse cx="262" cy="172" rx="18" ry="5" fill="#FFFFFF"/><ellipse cx="322" cy="172" rx="18" ry="5" fill="#FFFFFF"/>
      ${r(290, 156, 8, 14, '#DDEFF7', 2)}${WINDOW(300, 40, 70, 56)}`
  },
  home_end: {
    situation: 'any', icon: 'home',
    title: { kk: 'Үйге', ru: 'Домой' },
    spots: { start: [120, 272], mom: [246, 274] },
    npcs: { mom: [292, 274] },
    draw: () => `
      ${r(0, 0, 400, 300, '#DCEBF2')}
      ${c(330, 52, 22, '#F4C152', 'opacity=".9"')}
      ${r(0, 205, 400, 95, '#BFDDB0')}
      ${r(150, 120, 120, 90, '#F2E3CF', 4)}<path d="M138 124 L210 72 L282 124 Z" fill="#C8553D"/>
      ${r(196, 160, 30, 50, '#2E7D74', 4)}${WINDOW(160, 136, 30, 28)}${WINDOW(234, 136, 30, 28)}
      <path d="M170 300 L198 212 H226 L254 300 Z" fill="#E9E3D8"/>
      ${c(60, 190, 26, '#94C786')}${r(56, 204, 6, 28, '#A9784F')}`
  },

  // ——— Поликлиника ———
  clinic_reception: {
    situation: 'doctor', icon: 'clinic',
    title: { kk: 'Тіркеу орны', ru: 'Регистратура' },
    spots: { start: [102, 272], counter: [196, 270] },
    npcs: { nurse: [258, 214], mom: [36, 276] },
    photo: { x: 296, y: 18, w: 92, h: 70 },
    draw: () => `
      ${r(0, 0, 400, 300, '#EAF1EE')}
      ${FLOOR_TILE(200)}
      ${r(150, 28, 140, 30, '#FFFFFF', 6)}${t(220, 49, 'ТІРКЕУ', 13, '#2E7D74')}
      <path d="M212 70 h16 v-8 h8 v8 h16 v8 h-16 v8 h-8 v-8 h-16 Z" fill="#C8553D" opacity=".75" transform="translate(-12 0)"/>
      ${PLANT(60, 200)}`,
    front: () => `${r(160, 196, 180, 54, '#9FC9C2', 6)}${r(152, 188, 196, 12, '#D5E3DE', 4)}`
  },
  waiting_room: {
    situation: 'doctor', icon: 'chair',
    title: { kk: 'Күту залы', ru: 'Зал ожидания' },
    spots: { start: [70, 272], chair: [222, 266] },
    npcs: { mom: [330, 270] },
    draw: () => `
      ${r(0, 0, 400, 300, '#F1F4EE')}
      ${FLOOR_TILE(200)}
      ${c(320, 56, 22, '#FFFFFF', 'stroke="#B9C9C4" stroke-width="4"')}<path d="M320 56 V42 M320 56 L330 62" stroke="#3B4A52" stroke-width="3" stroke-linecap="round"/>
      ${r(30, 70, 70, 128, '#9FC9C2', 6)}${r(46, 82, 38, 22, '#FFFFFF', 4)}${t(65, 98, '12', 13, '#2E7D74')}
      ${[0, 1, 2].map(i => `${r(160 + i * 50, 196, 40, 10, '#3A6EA5', 4)}${r(160 + i * 50, 170, 40, 28, '#3A6EA5', 6)}${r(166 + i * 50, 206, 4, 22, '#7C8A92')}${r(190 + i * 50, 206, 4, 22, '#7C8A92')}`).join('')}
      ${r(330, 196, 50, 30, '#E8B04B', 6)}${c(344, 192, 7, '#C8553D')}${r(354, 184, 14, 12, '#5E9E5A', 3)}`
  },
  doctor_office: {
    situation: 'doctor', icon: 'stetho',
    title: { kk: 'Дәрігер кабинеті', ru: 'Кабинет врача' },
    spots: { door: [50, 272], doctor: [206, 270] },
    npcs: { doctor: [268, 266] },
    photo: { x: 300, y: 16, w: 88, h: 66 },
    draw: () => `
      ${r(0, 0, 400, 300, '#F3F7F6')}
      ${FLOOR_TILE(200)}
      ${r(130, 40, 46, 70, '#FFFFFF', 4)}${[0, 1, 2, 3].map(i => t(153, 60 + i * 14, ['Ш Б', 'М Н К', 'Ы М Б Ш', 'Б Ы Н К М'][i], 11 - i * 2, '#3B4A52', 800)).join('')}
      ${r(300, 150, 90, 10, '#C9A57E', 3)}${r(308, 160, 6, 44, '#A9784F')}${r(376, 160, 6, 44, '#A9784F')}
      ${r(318, 122, 44, 28, '#3B4A52', 4)}${r(322, 126, 36, 20, '#9FC9C2', 2)}
      ${r(14, 110, 46, 92, '#9FC9C2', 4)}`
  },
  exam: {
    situation: 'doctor', icon: 'stetho',
    title: { kk: 'Тексеру', ru: 'Осмотр' },
    spots: { couch: [176, 266] },
    npcs: { doctor: [262, 266] },
    draw: () => `
      ${r(0, 0, 400, 300, '#F3F7F6')}
      ${FLOOR_TILE(200)}
      ${r(60, 168, 180, 22, '#9FC9C2', 8)}${r(60, 158, 50, 14, '#FFFFFF', 7)}${r(76, 190, 8, 30, '#7C8A92')}${r(216, 190, 8, 30, '#7C8A92')}
      ${r(312, 150, 70, 8, '#D5E3DE', 3)}${r(344, 158, 6, 60, '#B9C9C4')}
      ${r(318, 140, 18, 8, '#5B6B73', 3)}${r(340, 134, 6, 14, '#E8B04B', 2)}${r(352, 142, 22, 4, '#C9A57E', 2)}
      ${WINDOW(40, 50, 70, 60)}`
  }
};

// Маленькие значки для полосы плана и вариантов ответа (24×24, линии).
// ——— Сгенерированные фоны (4:3, без людей и надписей) ———
// Если для сцены есть картинка, рисуется она, а точки и места персонажей подогнаны под её композицию.
// Надписи накладываются здесь, потому что генераторы портят кириллицу. Без картинки остаётся SVG-сцена.
const label = (x, y, text, size = 11, fill = '#2E4A48', weight = 800) =>
  `<text x="${x}" y="${y}" font-family="Nunito, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle">${text}</text>`;
const artUrl = id => new URL(`../img/scenes/${id}.webp`, import.meta.url).href;
const artImage = (id, extra = '') => `<image href="${artUrl(id)}" x="0" y="0" width="400" height="300" preserveAspectRatio="none" ${extra}/>`;

const ART = {
  school_entrance: {
    spots: { start: [96, 272], door: [293, 266] },
    npcs: { mom: [36, 276] },
    photo: { x: 14, y: 10, w: 96, h: 72 },
    overlay: () => label(293, 145.5, 'МЕКТЕП', 11)
  },
  cloakroom: {
    spots: { start: [60, 272], hook: [262, 268] },
    npcs: {}
  },
  classroom: {
    spots: { door: [36, 272], teacher: [168, 268], desk: [318, 278] },
    npcs: { teacher: [118, 264] },
    photo: { x: 300, y: 18, w: 88, h: 66 },
    overlay: () => label(176, 86, 'Сәлем!', 15, '#F4F1E6', 700)
  },
  corridor: {
    spots: { start: [80, 272], quiet: [318, 272] },
    npcs: {},
    overlay: () => `<rect x="256" y="64" width="48" height="31" rx="6" fill="#FFFFFF" stroke="#8DBF7F" stroke-width="2"/>${label(280, 77.5, 'тыныш', 8.5)}${label(280, 89, 'бұрыш', 8.5)}`
  },
  toilet: {
    spots: { start: [70, 272], door: [326, 268] },
    npcs: {},
    overlay: () => label(326, 86, 'WC', 13)
  },
  canteen: {
    spots: { start: [60, 272], table: [292, 276] },
    npcs: {}
  },
  home_end: {
    spots: { start: [110, 272], mom: [250, 274] },
    npcs: { mom: [300, 276] }
  },
  clinic_reception: {
    spots: { start: [100, 272], counter: [190, 272] },
    npcs: { nurse: [240, 228], mom: [36, 276] },
    photo: { x: 112, y: 14, w: 82, h: 62 },
    overlay: () => label(305, 71, 'ТІРКЕУ', 15),
    // Передняя стенка стойки из той же картинки закрывает ноги медсестры.
    artFront: () => `<clipPath id="qd-counter"><rect x="160" y="153" width="227" height="80"/></clipPath>${artImage('clinic_reception', 'clip-path="url(#qd-counter)"')}`
  },
  waiting_room: {
    spots: { start: [64, 272], chair: [217, 270] },
    npcs: { mom: [330, 272] }
  },
  doctor_office: {
    spots: { door: [44, 272], doctor: [200, 272] },
    npcs: { doctor: [262, 268] },
    photo: { x: 300, y: 16, w: 88, h: 66 }
  },
  exam: {
    spots: { couch: [170, 270] },
    npcs: { doctor: [268, 268] }
  }
};

for (const [id, a] of Object.entries(ART)) {
  const sc = SCENES[id];
  if (!sc) continue;
  // Порядок точек не меняется: первая точка — вход в сцену.
  for (const k of Object.keys(sc.spots)) if (!a.spots[k]) throw new Error(`art spots: ${id}.${k}`);
  Object.assign(sc, { art: artUrl(id), spots: Object.fromEntries(Object.keys(sc.spots).map(k => [k, a.spots[k]])), npcs: a.npcs, overlay: a.overlay, artFront: a.artFront });
  if (a.photo) sc.photo = a.photo;
}

export const SCENE_ART = Object.values(SCENES).map(sc => sc.art).filter(Boolean);

export function sceneBackground(id) {
  const sc = SCENES[id];
  if (!sc) return '';
  if (!sc.art) return sc.draw();
  return artImage(id) + (sc.overlay ? sc.overlay() : '');
}

export function sceneFront(id) {
  const sc = SCENES[id];
  if (!sc) return '';
  if (sc.art) return sc.artFront ? sc.artFront() : '';
  return sc.front ? sc.front() : '';
}

const ICONS = {
  door: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="15" cy="12" r="1"/>',
  hanger: '<path d="M12 6a2 2 0 1 1 2 2c-1 .5-2 1-2 2l8 6H4l8-6"/>',
  desk: '<path d="M3 10h18M5 10v9M19 10v9M8 6h8v4H8z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  toilet: '<circle cx="8" cy="5" r="2"/><path d="M6 9h4v10H6zM16 9l3 6h-6z"/><circle cx="16" cy="5" r="2"/>',
  plate: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  clinic: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  chair: '<path d="M7 4h10v8H7zM5 12h14M7 12v8M17 12v8"/>',
  stetho: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v3a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="12" r="2"/>',
  wave: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-5-2-6.5-4L4 14"/>',
  speak: '<path d="M4 5h16v11H9l-5 4z"/>',
  card: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 10h8M8 14h5"/>',
  hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V3.5a1.5 1.5 0 0 1 3 0V10M14 10V5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7H9a5 5 0 0 1-5-5v-3a1.5 1.5 0 0 1 3 0"/>',
  holdhand: '<circle cx="7" cy="5" r="2"/><circle cx="17" cy="5" r="2"/><path d="M7 8v6M17 8v6M7 11h10M7 14l-2 6M17 14l2 6"/>',
  run: '<circle cx="14" cy="4" r="2"/><path d="M10 21l3-6-3-3 4-4 3 3h3M6 12l4-4"/>',
  quiet: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>',
  breathe: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  toy: '<circle cx="12" cy="13" r="6"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="7" r="2.5"/>',
  mouth: '<path d="M5 11c2 4 12 4 14 0"/><path d="M5 11c4-2 10-2 14 0"/>',
  cover: '<rect x="5" y="6" width="14" height="12" rx="6"/><path d="M8 12h8"/>',
  ask: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17v.5"/>',
  cry: '<circle cx="12" cy="12" r="9"/><path d="M8 10h.01M16 10h.01M9 16c2-1.5 4-1.5 6 0M8 12v3"/>',
  star: '<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6-5.4-3.2-5.4 3.2 1.3-6-4.5-4 6-.6z"/>',
  car: '<path d="M3 15l2-5a2 2 0 0 1 2-1.5h10a2 2 0 0 1 2 1.5l2 5v3H3z"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/><path d="M6 12h12"/>',
  dino: '<path d="M4 18c0-5 3-8 8-8h2V6a2 2 0 0 1 4 0v3h2l-2 2v3c0 3-2 4-4 4H4z"/><path d="M8 18v2M13 18v2"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  note: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  cat: '<path d="M5 20v-8l-1-6 4 3h8l4-3-1 6v8z"/><path d="M9 14h.01M15 14h.01M11 17h2"/>',
  rocket: '<path d="M12 3c3 2 5 6 5 10l-2 3H9l-2-3c0-4 2-8 5-10z"/><circle cx="12" cy="10" r="1.6"/><path d="M9 16l-2 4M15 16l2 4M12 17v4"/>',
  ball: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16"/>',
  train: '<rect x="5" y="4" width="14" height="12" rx="3"/><path d="M5 11h14M8 20l2-4M16 20l-2-4"/><circle cx="9" cy="13.5" r=".8"/><circle cx="15" cy="13.5" r=".8"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/>',
  speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
  check: '<path d="M5 12l4 4 10-10"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  gamepad: '<rect x="3" y="8" width="18" height="10" rx="5"/><path d="M8 11v4M6 13h4M15.5 12h.01M17.5 14h.01"/>',
  refresh: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  leaf: '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>'
};

export function icon(name, size = 22) {
  const body = ICONS[name] || ICONS.star;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const SITUATIONS = {
  school: { title: { kk: 'Мектептегі алғашқы күн', ru: 'Первый день в школе' }, icon: 'desk' },
  doctor: { title: { kk: 'Дәрігерге бару', ru: 'Поход к врачу' }, icon: 'stetho' }
};

// Какие сцены можно подписать фото настоящего места.
export const PHOTO_SCENES = Object.entries(SCENES).filter(([, s]) => s.photo).map(([id]) => id);
