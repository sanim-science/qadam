// Переписывает шаблон социальной истории через Gemini под конкретного ребёнка.
// Работает и как Edge Function Netlify (/api/story, лимит ожидания ~40 с),
// и как обычная функция (/.netlify/functions/story, лимит 10 с на бесплатном тарифе).
// Ключ берётся из переменной окружения GEMINI_API_KEY и в браузер не попадает.
// В запросе нет имени ребёнка и фото — только тексты шагов и особенности (возраст, речь, страхи).

export const config = { path: '/api/story' };

const env = key => globalThis.Netlify?.env?.get?.(key) ?? globalThis.process?.env?.[key];
const MODELS = () => [...new Set([env('GEMINI_MODEL'), 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-flash-latest'].filter(Boolean))];
const MAX_BODY = 60_000;
const UPSTREAM_MS = 34_000;

const PAIR = { type: 'object', properties: { kk: { type: 'string' }, ru: { type: 'string' } }, required: ['kk', 'ru'] };
const SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          text: PAIR,
          say: PAIR,
          choice: {
            type: 'object',
            properties: {
              q: PAIR,
              options: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, label: PAIR, reply: PAIR }, required: ['id', 'label', 'reply'] } }
            },
            required: ['q', 'options']
          }
        },
        required: ['id', 'text']
      }
    }
  },
  required: ['id', 'steps']
};

// Разные версии API принимают формат ответа по-разному: пробуем по очереди, пока не будет не-400.
const OUTPUT_CONFIGS = [
  { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'low' } },
  { responseFormat: { text: { mimeType: 'application/json', schema: SCHEMA } } },
  { responseMimeType: 'application/json' }
];

export const SYSTEM = `Ты — специалист по коррекционной педагогике. Ты переписываешь социальную историю (по правилам Кэрол Грей) для конкретного ребёнка с аутизмом, чтобы подготовить его к новой ситуации.
Тебе дают шаги истории на казахском (kk) и русском (ru) и особенности ребёнка: возраст (age), как он говорит (speech: phrases — фразами, words — отдельными словами, none — не говорит), что ему трудно (fears), что он любит (interests), что его успокаивает (calmer).
Правила:
1. Сохраняй смысл, порядок и события каждого шага. Не добавляй новых людей, мест, событий и обещаний. Не удаляй шаги.
2. Текст шага (text) — от первого лица ребёнка («я», «мен»). Реплика (say) — слова персонажа, их смысл не меняй.
3. Коротко и просто: 1–2 предложения, не больше 12 слов в предложении. Для speech = words или none — ещё проще и короче. Для возраста до 6 лет — самые простые слова.
4. Спокойно и буквально: без метафор, шуток, иронии, восклицаний подряд. Нельзя обещать «не больно». Нельзя стыдить, пугать, наказывать.
5. Если шаг касается того, что ребёнку трудно, признай чувство и оставь конкретное действие из исходного текста.
6. Казахский — естественный литературный казахский, не калька с русского. Русский — естественный.
7. Подстановки в фигурных скобках ({name}, {teacher}, {doctor}, {calm}, {wait}) оставляй точно как есть.
8. Не меняй id шагов и id вариантов ответа. Варианты ответа (label) — короткие, до 6 слов. Ответы (reply) — поддерживающие, без оценки «неправильно».
Верни только JSON без пояснений, в том же виде, что и шаги на входе:
{"id": "...", "steps": [{"id": "s1", "text": {"kk": "...", "ru": "..."}, "say": {"kk": "...", "ru": "..."}, "choice": {"q": {"kk": "...", "ru": "..."}, "options": [{"id": "...", "label": {"kk": "...", "ru": "..."}, "reply": {"kk": "...", "ru": "..."}}]}}]}
Поля say и choice — только у тех шагов, где они есть на входе.`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export function parseModelJson(text) {
  const clean = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(clean);
}

async function callGemini(key, model, input, generationConfig, deadline) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(1000, deadline - Date.now()));
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
        generationConfig: { temperature: 0.4, ...generationConfig }
      }),
      signal: ctrl.signal
    });
    const body = await r.json().catch(() => null);
    if (!r.ok) return { status: r.status, error: `gemini ${r.status}`, detail: body?.error?.message };
    const parts = body?.candidates?.[0]?.content?.parts || [];
    const text = parts.filter(p => !p.thought).map(p => p.text || '').join('');
    try { return { story: parseModelJson(text) }; } catch { return { status: 200, error: 'bad-json-from-model' }; }
  } catch (e) {
    return { status: 0, error: e?.name === 'AbortError' ? 'timeout' : 'gemini-failed' };
  } finally {
    clearTimeout(timer);
  }
}

export default async (req) => {
  const key = env('GEMINI_API_KEY');
  if (req.method === 'GET') return json({ ok: !!key, model: MODELS()[0] });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!key) return json({ error: 'no-key' }, 503);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: 'too-large' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: 'bad-json' }, 400); }
  const story = body?.story;
  if (!story || !Array.isArray(story.steps) || story.steps.length > 12) return json({ error: 'bad-story' }, 400);

  const f = body.features || {};
  const input = {
    child: {
      age: Number(f.age) || 7,
      speech: ['phrases', 'words', 'none'].includes(f.speech) ? f.speech : 'phrases',
      fears: Array.isArray(f.fears) ? f.fears.slice(0, 8).map(String) : [],
      interests: Array.isArray(f.interests) ? f.interests.slice(0, 8).map(String) : [],
      calmer: String(f.calmer || '')
    },
    story
  };

  const deadline = Date.now() + UPSTREAM_MS;
  let last = null;
  for (const model of MODELS()) {
    for (const cfg of OUTPUT_CONFIGS) {
      const res = await callGemini(key, model, input, cfg, deadline);
      if (res.story) return json({ story: res.story, model });
      last = res;
      if (res.status !== 400) break; // 400 — не понял формат запроса: пробуем следующий формат
    }
    if (last?.status !== 404) break; // 404 — модели нет: пробуем следующую модель
  }
  return json({ error: last?.error || 'failed', detail: last?.detail }, 502);
};
