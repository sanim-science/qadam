// Генератор историй: из библиотеки шагов собирает три сценария под ребёнка
// («обычный день», «если шумно или страшно», «если что-то пошло не так»)
// и подставляет имя, учителя, успокаивающее действие и награду.
import { STEPS, CALMERS, WAIT_ACTIVITIES, REWARDS, VARIANTS, calmStep, breatheStep } from './library.js';
import { SCENES } from './scenes.js';

const has = (list, x) => Array.isArray(list) && list.includes(x);

// Что из анкеты влияет на историю.
export function features(profile = {}) {
  return {
    age: Number(profile.age) || 7,
    speech: ['phrases', 'words', 'none'].includes(profile.speech) ? profile.speech : 'phrases',
    fears: Array.isArray(profile.fears) ? profile.fears : [],
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    calmer: CALMERS[profile.calmers?.[0]] ? profile.calmers[0] : 'breathe'
  };
}

function schoolSteps(variant, f) {
  const s = STEPS.school;
  const noisy = has(f.fears, 'noise') || has(f.fears, 'bell');
  if (variant === 'usual') {
    const out = [s.entrance(), s.cloakroom(), s.meetTeacher(f.speech), s.desk(), s.bell(noisy)];
    if (noisy) out.push(calmStep('corridor', 'start', f.calmer));
    out.push(s.toilet(f.speech), s.canteen(), s.schoolEnd());
    return out;
  }
  if (variant === 'calm') {
    const out = [s.entrance(), s.meetTeacher(f.speech), s.bell(noisy), calmStep('corridor', 'start', f.calmer), s.quietCorner(f.calmer), breatheStep('corridor', 'quiet'), s.desk(), s.schoolEnd()];
    return out;
  }
  // oops
  return [s.momLeaves(), s.lostHook(), s.meetTeacher(f.speech), s.planChange(), s.spill(), s.schoolEnd()];
}

function doctorSteps(variant, f) {
  const d = STEPS.doctor;
  const touch = has(f.fears, 'touch');
  if (variant === 'usual') {
    const out = [d.reception(), d.waiting()];
    if (has(f.fears, 'waiting')) out.push(calmStep('waiting_room', 'chair', f.calmer, ['mom']));
    out.push(d.meetDoctor(f.speech), d.stethoscope(touch), d.mouth(), d.ears(), d.doctorEnd());
    return out;
  }
  if (variant === 'calm') {
    const out = [d.reception(), d.waiting(), d.meetDoctor(f.speech), d.scared(), breatheStep('doctor_office', 'doctor', ['doctor']), d.stethoscope(touch)];
    if (has(f.fears, 'injection')) out.push(d.injection());
    out.push(d.doctorEnd());
    return out;
  }
  return [d.reception(), d.longWait(), d.mask(), d.meetDoctor(f.speech), d.stopCard(), d.doctorEnd()];
}

// Шаблон истории: тексты ещё с подстановками {name}, {calm} и т. п.
// Именно шаблон уходит в ИИ — имя ребёнка с телефона не уходит.
export function buildTemplate(situation, variant, profile) {
  const f = features(profile);
  const steps = (situation === 'doctor' ? doctorSteps : schoolSteps)(variant, f)
    .map((step, i) => ({ id: `s${i + 1}`, npcs: [], ...step }));
  const rewardKey = f.interests.find(k => REWARDS[k]) || 'default';
  return {
    id: `${situation}-${variant}`,
    situation, variant,
    title: VARIANTS[variant],
    reward: rewardKey,
    steps
  };
}

export function buildTemplates(situation, profile) {
  return Object.keys(VARIANTS).map(v => buildTemplate(situation, v, profile));
}

// Подстановки для конкретного ребёнка.
export function substitutions(profile = {}) {
  const f = features(profile);
  const name = (profile.name || '').trim() || { kk: 'балақан', ru: 'малыш' };
  const teacher = (profile.teacherName || '').trim();
  const doctor = (profile.doctorName || '').trim();
  const wait = WAIT_ACTIVITIES[f.interests.find(k => WAIT_ACTIVITIES[k])] || WAIT_ACTIVITIES.default;
  return {
    name: typeof name === 'string' ? { kk: name, ru: name } : name,
    teacher: teacher ? { kk: teacher, ru: teacher } : { kk: 'сенің мұғалімің', ru: 'твой учитель' },
    doctor: doctor ? { kk: doctor, ru: doctor } : { kk: 'дәрігер', ru: 'доктор' },
    calm: { kk: CALMERS[f.calmer].kk, ru: CALMERS[f.calmer].ru },
    wait: { kk: wait.kk, ru: wait.ru }
  };
}

function fill(text, subs, lang) {
  return String(text ?? '').replace(/\{(\w+)\}/g, (m, key) => subs[key]?.[lang] ?? m);
}

function fillPair(pair, subs) {
  if (!pair) return pair;
  return { ...pair, kk: fill(pair.kk, subs, 'kk'), ru: fill(pair.ru, subs, 'ru') };
}

// Готовая история: шаблон + подстановки.
export function resolveStory(template, profile) {
  const subs = substitutions(profile);
  return {
    ...template,
    steps: template.steps.map(step => ({
      ...step,
      text: fillPair(step.text, subs),
      say: fillPair(step.say, subs),
      choice: step.choice && {
        q: fillPair(step.choice.q, subs),
        options: step.choice.options.map(o => ({ ...o, label: fillPair(o.label, subs), reply: fillPair(o.reply, subs) }))
      }
    }))
  };
}

// Сцена, в которой аватар начинает шаг: если сцена сменилась — с первой точки сцены.
export function startSpot(steps, index) {
  const step = steps[index];
  const prev = steps[index - 1];
  if (prev && prev.scene === step.scene) return prev.at;
  return Object.keys(SCENES[step.scene].spots)[0];
}
