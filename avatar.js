import { hasPerson, personImage, KID_H, ADULT_H } from './people.js';

// Аватар ребёнка и взрослые персонажи. Если есть сгенерированная картинка — рисуется она, иначе простая SVG-фигура.
// Начало координат у фигуры — между ступнями, рост ребёнка около 122 единиц.

export const SKINS = ['#F4D2B5', '#E3B08A', '#C98E64', '#8D5A3B'];
export const HAIR_COLORS = ['#2B1D14', '#5A3A22', '#A0662E', '#D9B26A', '#1E1E1E'];
export const HAIRS = ['short', 'long', 'curly', 'bun', 'ponytail'];
export const CLOTHES = ['#2E7D74', '#3A6EA5', '#C8553D', '#E8B04B', '#7A5C9E', '#5E9E5A', '#D9738F', '#7C8A92'];

// preset — готовый сгенерированный герой; null — герой, собранный в конструкторе.
export const DEFAULT_AVATAR = {
  preset: 'boy_1', skin: 1, hair: 'short', hairColor: 0, top: '#3A6EA5', bottom: '#2F3E4E', backpack: '#E8B04B', glasses: false
};

function hairShape(style, color) {
  const top = `<path d="M-21 -97 Q-22 -122 0 -122 Q22 -122 21 -97 Q15 -109 0 -110 Q-13 -109 -21 -97 Z" fill="${color}"/>`;
  switch (style) {
    case 'long':
      return `<rect x="-24" y="-104" width="9" height="40" rx="4.5" fill="${color}"/>
              <rect x="15" y="-104" width="9" height="40" rx="4.5" fill="${color}"/>${top}`;
    case 'curly':
      return [[-18, -104], [-11, -115], [0, -119], [11, -115], [18, -104], [-21, -94], [21, -94]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.5" fill="${color}"/>`).join('');
    case 'bun':
      return `<circle cx="0" cy="-125" r="9" fill="${color}"/>${top}`;
    case 'ponytail':
      return `<ellipse cx="25" cy="-98" rx="7" ry="14" fill="${color}" transform="rotate(14 25 -98)"/>${top}`;
    default:
      return top;
  }
}

function face(skin, glasses) {
  return `
    <rect x="-5" y="-80" width="10" height="9" fill="${skin}"/>
    <circle cx="-20" cy="-96" r="4" fill="${skin}"/><circle cx="20" cy="-96" r="4" fill="${skin}"/>
    <circle cx="0" cy="-97" r="20" fill="${skin}"/>
    <circle cx="-7" cy="-97" r="2.6" fill="#2A2A2A"/><circle cx="7" cy="-97" r="2.6" fill="#2A2A2A"/>
    <circle cx="-12" cy="-89" r="3.6" fill="#E98A7A" opacity=".32"/><circle cx="12" cy="-89" r="3.6" fill="#E98A7A" opacity=".32"/>
    <path d="M-6 -88 Q0 -83 6 -88" stroke="#2A2A2A" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${glasses ? `<g stroke="#2A2A2A" stroke-width="1.6" fill="none"><circle cx="-7" cy="-97" r="6"/><circle cx="7" cy="-97" r="6"/><path d="M-1 -97 H1"/></g>` : ''}`;
}

// Части фигуры без обёртки — общие для ребёнка и взрослых.
// opts.legs — длина ног: у взрослых ноги длиннее, а голова того же размера.
function figure(a, opts = {}) {
  const skin = SKINS[a.skin] ?? SKINS[1];
  const hairColor = HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[0];
  const legs = opts.legs || 34;
  const up = -(legs - 34); // насколько поднять верх тела
  const pack = opts.backpack && a.backpack
    ? `<rect x="-25" y="-72" width="50" height="38" rx="11" fill="${a.backpack}"/>`
    : '';
  const straps = opts.backpack && a.backpack
    ? `<path d="M-12 -72 V-40 M12 -72 V-40" stroke="${a.backpack}" stroke-width="4" stroke-linecap="round"/>`
    : '';
  return `
      <ellipse cx="0" cy="0" rx="24" ry="5" fill="#000" opacity=".08"/>
      <rect x="-14" y="${-legs - 2}" width="12" height="${legs}" rx="4" fill="${a.bottom}"/>
      <rect x="2" y="${-legs - 2}" width="12" height="${legs}" rx="4" fill="${a.bottom}"/>
      <ellipse cx="-9" cy="-2" rx="9" ry="4.5" fill="#33383D"/>
      <ellipse cx="9" cy="-2" rx="9" ry="4.5" fill="#33383D"/>
      <g transform="translate(0 ${up})">
        ${pack}
        <rect x="-29" y="-70" width="10" height="34" rx="5" fill="${a.top}"/>
        <rect x="19" y="-70" width="10" height="34" rx="5" fill="${a.top}"/>
        <circle cx="-24" cy="-36" r="5" fill="${skin}"/><circle cx="24" cy="-36" r="5" fill="${skin}"/>
        <rect x="-20" y="-74" width="40" height="44" rx="13" fill="${a.top}"/>
        ${straps}
        ${opts.extra || ''}
        ${face(skin, a.glasses)}
        ${hairShape(a.hair, hairColor)}
      </g>`;
}

// Фигура ребёнка. opts.backpack — показывать рюкзак (сцены школы).
export function childSVG(a = DEFAULT_AVATAR, opts = {}) {
  const av = { ...DEFAULT_AVATAR, ...a };
  if (av.preset && hasPerson(av.preset)) return `<g class="kid">${personImage(av.preset, KID_H)}</g>`;
  return `<g class="kid">${figure(av, opts)}</g>`;
}

// Взрослые персонажи: учитель, врач, медсестра, мама.
const ADULTS = {
  teacher_f: { skin: 1, hair: 'bun', hairColor: 1, top: '#7A5C9E', bottom: '#3B3F55' },
  teacher_m: { skin: 1, hair: 'short', hairColor: 4, top: '#3A6EA5', bottom: '#2F3E4E', glasses: true },
  doctor_f: { skin: 0, hair: 'bun', hairColor: 0, top: '#9FC9C2', bottom: '#5B6B73', coat: true },
  doctor_m: { skin: 2, hair: 'short', hairColor: 4, top: '#9FC9C2', bottom: '#5B6B73', coat: true, glasses: true },
  nurse: { skin: 1, hair: 'ponytail', hairColor: 2, top: '#9FC9C2', bottom: '#9FC9C2' },
  mom: { skin: 1, hair: 'long', hairColor: 0, top: '#C8553D', bottom: '#3B3F55' }
};

export function adultSVG(kind) {
  if (hasPerson(kind)) return `<g class="adult">${personImage(kind, ADULT_H)}</g>`;
  const p = ADULTS[kind] || ADULTS.teacher_f;
  const coat = p.coat
    ? `<path d="M-21 -73 H21 V-26 H-21 Z" fill="#FFFFFF" stroke="#D5DEE0" stroke-width="1.2"/>
       <path d="M0 -73 L-7 -56 M0 -73 L7 -56" stroke="#C9D3D6" stroke-width="1.6"/>
       <path d="M-8 -72 Q-11 -55 -3 -50 Q4 -47 6 -54" stroke="#3B4A52" stroke-width="2" fill="none"/>
       <circle cx="6" cy="-55" r="3" fill="#8A9AA2"/>`
    : '';
  return `<g class="adult"><g transform="scale(1.22)">${figure({ ...p, backpack: null }, { legs: 58, extra: coat })}</g></g>`;
}

// Отдельная картинка аватара для анкеты.
export function avatarPreview(a, size = 140) {
  return `<svg viewBox="-42 -138 84 146" width="${size}" height="${Math.round(size * 146 / 84)}" role="img" aria-hidden="true">${childSVG(a, { backpack: true })}</svg>`;
}
