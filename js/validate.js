// Проверка истории перед показом ребёнку. Ловит и ошибки генератора, и «фантазии» ИИ:
// лишние шаги, пустые реплики, длинные тексты, обещания вроде «не больно».
import { SCENES } from './scenes.js';

export const LIMITS = { text: 220, say: 120, q: 90, label: 60, reply: 160, minSteps: 3, maxSteps: 12 };

// Фразы, которых в историях быть не должно: ложные обещания и пугающие слова.
const FORBIDDEN = [
  /не\s+(будет\s+)?больно/i,
  /совсем\s+не\s+больно/i,
  /ауырмайды/i,
  /ешқандай\s+ауырсыну/i,
  /накаж/i,
  /жаза(ла|сы)/i,
  /плох(ой|ая|о)\s+(мальчик|девочка|ребёнок)/i,
  /жаман\s+бала/i
];

export const ALLOWED_TOKENS = ['name', 'teacher', 'doctor', 'calm', 'wait'];

function checkPair(pair, max, where, errors, { tokens = false } = {}) {
  for (const lang of ['kk', 'ru']) {
    const v = pair?.[lang];
    if (typeof v !== 'string' || !v.trim()) { errors.push(`${where}.${lang}: пусто`); continue; }
    if (v.length > max) errors.push(`${where}.${lang}: длиннее ${max}`);
    if (FORBIDDEN.some(re => re.test(v))) errors.push(`${where}.${lang}: запрещённая фраза`);
    const found = [...v.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
    if (!tokens && found.length) errors.push(`${where}.${lang}: осталась подстановка {${found[0]}}`);
    if (tokens && found.some(k => !ALLOWED_TOKENS.includes(k))) errors.push(`${where}.${lang}: неизвестная подстановка`);
  }
}

// opts.template = true — тексты ещё с подстановками (шаблон для ИИ).
export function validateStory(story, opts = {}) {
  const errors = [];
  const steps = story?.steps;
  if (!Array.isArray(steps)) return ['нет шагов'];
  if (steps.length < LIMITS.minSteps || steps.length > LIMITS.maxSteps) errors.push(`шагов: ${steps.length}`);
  const ids = new Set();
  steps.forEach((s, i) => {
    const w = `шаг ${i + 1}`;
    if (!s.id || ids.has(s.id)) errors.push(`${w}: id`);
    ids.add(s.id);
    const scene = SCENES[s.scene];
    if (!scene) { errors.push(`${w}: нет сцены ${s.scene}`); return; }
    if (!scene.spots[s.at]) errors.push(`${w}: нет точки ${s.at}`);
    checkPair(s.text, LIMITS.text, `${w}.text`, errors, { tokens: opts.template });
    if (s.say) checkPair(s.say, LIMITS.say, `${w}.say`, errors, { tokens: opts.template });
    if (s.choice) {
      checkPair(s.choice.q, LIMITS.q, `${w}.q`, errors, { tokens: opts.template });
      const o = s.choice.options;
      if (!Array.isArray(o) || o.length < 2 || o.length > 3) errors.push(`${w}: вариантов ${o?.length}`);
      else {
        if (!o.some(x => x.good)) errors.push(`${w}: нет хорошего варианта`);
        o.forEach((x, j) => {
          checkPair(x.label, LIMITS.label, `${w}.opt${j + 1}`, errors, { tokens: opts.template });
          checkPair(x.reply, LIMITS.reply, `${w}.reply${j + 1}`, errors, { tokens: opts.template });
        });
      }
    }
  });
  if (!steps[steps.length - 1]?.end) errors.push('последний шаг должен быть концом истории');
  return errors;
}

// Переписанные ИИ тексты применяем только к тем же шагам и вариантам ответа,
// и только если после замены история проходит проверку.
export function mergeRewrite(template, rewrite) {
  if (!rewrite || !Array.isArray(rewrite.steps)) return { story: template, applied: 0, errors: ['пустой ответ'] };
  const byId = new Map(rewrite.steps.map(s => [s.id, s]));
  let applied = 0;
  const steps = template.steps.map(step => {
    const r = byId.get(step.id);
    if (!r) return step;
    const next = { ...step };
    const pick = (orig, cand) => (cand && typeof cand.kk === 'string' && typeof cand.ru === 'string' ? { ...orig, kk: cand.kk.trim(), ru: cand.ru.trim() } : orig);
    next.text = step.lock ? step.text : pick(step.text, r.text); // вычитанный текст ИИ не меняет
    if (step.say) next.say = pick(step.say, r.say);
    if (step.choice) {
      const ro = new Map((r.choice?.options || []).map(o => [o.id, o]));
      next.choice = {
        q: pick(step.choice.q, r.choice?.q),
        options: step.choice.options.map(o => {
          const x = ro.get(o.id);
          return x ? { ...o, label: pick(o.label, x.label), reply: pick(o.reply, x.reply) } : o;
        })
      };
    }
    applied++;
    return next;
  });
  const story = { ...template, steps };
  const errors = validateStory(story, { template: true });
  return errors.length ? { story: template, applied: 0, errors } : { story, applied, errors: [] };
}
