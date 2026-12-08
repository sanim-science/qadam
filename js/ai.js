// Клиент ИИ: отправляет шаблон истории (без имени ребёнка и без фото) в серверную
// функцию Netlify, которая обращается к Claude (или Gemini). Ключ хранится только на сервере.
import { SCENES } from './scenes.js';
import { mergeRewrite } from './validate.js';

// Сначала Edge Function (/api/story, отвечает потоком и может ждать модель дольше), если её нет — обычная функция.
const ENDPOINTS = ['/api/story', '/.netlify/functions/story'];
let endpoint; // undefined — ещё не проверяли, null — ИИ недоступен

async function probe(url) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return false;
    return !!(await r.json())?.ok;
  } catch {
    return false;
  }
}

let checking = null;
export function aiAvailable() {
  if (endpoint !== undefined) return Promise.resolve(!!endpoint);
  checking ||= (async () => {
    let found = null;
    for (const url of ENDPOINTS) {
      if (await probe(url)) { found = url; break; }
    }
    endpoint = found;
    return !!found;
  })();
  return checking;
}

// В ИИ уходит только то, что нужно для текста: тексты шагов, название сцены, особенности ребёнка.
export function slimTemplate(t) {
  return {
    id: t.id,
    situation: t.situation,
    variant: t.variant,
    steps: t.steps.map(s => ({
      id: s.id,
      scene: SCENES[s.scene]?.title?.ru,
      text: s.text,
      ...(s.say ? { say: { kk: s.say.kk, ru: s.say.ru } } : {}),
      ...(s.choice ? {
        choice: {
          q: s.choice.q,
          options: s.choice.options.map(o => ({ id: o.id, good: !!o.good, label: o.label, reply: o.reply }))
        }
      } : {})
    }))
  };
}

// Переписать один шаблон. Возвращает { story, applied, errors }: при любой ошибке — исходный шаблон.
export async function rewriteTemplate(template, feats, { timeoutMs = 90000 } = {}) {
  if (!(await aiAvailable())) return { story: template, applied: 0, errors: ['ai-off'] };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ features: feats, story: slimTemplate(template) }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!r.ok) return { story: template, applied: 0, errors: [`http ${r.status}`] };
    const j = await r.json();
    if (!j?.story) return { story: template, applied: 0, errors: [j?.error || 'no-story'] };
    return mergeRewrite(template, j.story);
  } catch (e) {
    return { story: template, applied: 0, errors: [String(e?.name || e)] };
  }
}
