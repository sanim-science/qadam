// Переписывает шаблон социальной истории под конкретного ребёнка через Claude (Anthropic API).
// Если задан только GEMINI_API_KEY, работает через Gemini — как раньше.
// Работает и как Edge Function Netlify (/api/story), и как обычная функция (/.netlify/functions/story).
// Ключ берётся из переменных окружения (ANTHROPIC_API_KEY или GEMINI_API_KEY) и в браузер не попадает.
// В запросе нет имени ребёнка и фото — только тексты шагов и особенности (возраст, речь, страхи).

export const config = { path: '/api/story' };

const env = key => globalThis.Netlify?.env?.get?.(key) ?? globalThis.process?.env?.[key];
const uniq = list => [...new Set(list.filter(Boolean))];
const CLAUDE_MODELS = () => uniq([env('ANTHROPIC_MODEL'), 'claude-sonnet-5-5', 'claude-haiku-5-5']);
const GEMINI_MODELS = () => uniq([env('GEMINI_MODEL'), 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-flash-latest']);
const MAX_BODY = 60_000;
const UPSTREAM_MS = 80_000; // в Edge Function ответ идёт потоком, поэтому ждать можно дольше 40 с

function provider() {
  if (env('ANTHROPIC_API_KEY')) return { name: 'claude', key: env('ANTHROPIC_API_KEY'), models: CLAUDE_MODELS() };
  if (env('GEMINI_API_KEY')) return { name: 'gemini', key: env('GEMINI_API_KEY'), models: GEMINI_MODELS() };
  return null;
}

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

// Для Claude каждый объект схемы закрыт: additionalProperties: false.
const strict = s => {
  if (Array.isArray(s)) return s.map(strict);
  if (!s || typeof s !== 'object') return s;
  const out = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, strict(v)]));
  if (out.type === 'object') out.additionalProperties = false;
  return out;
};
const CLAUDE_SCHEMA = strict(SCHEMA);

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

async function post(url, headers, body, deadline) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(1000, deadline - Date.now()));
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await r.json().catch(() => null);
    return { r, data };
  } catch (e) {
    return { failed: e?.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}

// ——— Claude ———
async function callClaude(key, model, input, withSchema, deadline) {
  const body = {
    model,
    max_tokens: 8000,
    system: SYSTEM,
    messages: [{ role: 'user', content: JSON.stringify(input) }],
    ...(withSchema ? { output_config: { format: { type: 'json_schema', schema: CLAUDE_SCHEMA } } } : {})
  };
  const res = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body, deadline);
  if (res.failed) return { status: 0, error: res.failed };
  const { r, data } = res;
  if (!r.ok) return { status: r.status, error: `claude ${r.status}`, detail: data?.error?.message };
  if (data?.stop_reason === 'max_tokens' || data?.stop_reason === 'refusal') return { status: 200, error: `claude ${data.stop_reason}` };
  const text = (data?.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  try { return { story: parseModelJson(text) }; } catch { return { status: 200, error: 'bad-json-from-model' }; }
}

// ——— Gemini (запасной вариант) ———
const GEMINI_CONFIGS = [
  { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'low' } },
  { responseFormat: { text: { mimeType: 'application/json', schema: SCHEMA } } },
  { responseMimeType: 'application/json' }
];

async function callGemini(key, model, input, generationConfig, deadline) {
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
    generationConfig: { temperature: 0.4, ...generationConfig }
  };
  const res = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { 'x-goog-api-key': key }, body, deadline);
  if (res.failed) return { status: 0, error: res.failed };
  const { r, data } = res;
  if (!r.ok) return { status: r.status, error: `gemini ${r.status}`, detail: data?.error?.message };
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.filter(p => !p.thought).map(p => p.text || '').join('');
  try { return { story: parseModelJson(text) }; } catch { return { status: 200, error: 'bad-json-from-model' }; }
}

// Перебираем модели и форматы запроса: 400 — не тот формат, 404 — нет модели, 429/5xx — перегрузка.
async function rewrite(p, input) {
  const deadline = Date.now() + UPSTREAM_MS;
  const attempts = p.name === 'claude' ? [true, false] : GEMINI_CONFIGS;
  let last = null;
  for (const model of p.models) {
    for (const a of attempts) {
      const res = p.name === 'claude' ? await callClaude(p.key, model, input, a, deadline) : await callGemini(p.key, model, input, a, deadline);
      if (res.story) return { story: res.story, model, provider: p.name };
      last = res;
      if (res.status !== 400) break;
    }
    if (![404, 429, 500, 502, 503, 529].includes(last?.status) || Date.now() > deadline - 5000) break;
  }
  return { error: last?.error || 'failed', detail: last?.detail };
}

// В Edge Function заголовки уходят сразу, а пока модель пишет, раз в 5 с идёт пробел:
// так ответ не упирается в лимит ожидания заголовков. JSON.parse пробелы в начале пропускает.
function streamed(work) {
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const keepAlive = setInterval(() => controller.enqueue(enc.encode(' ')), 5000);
      try {
        controller.enqueue(enc.encode(' '));
        const result = await work;
        controller.enqueue(enc.encode(JSON.stringify(result)));
      } catch {
        controller.enqueue(enc.encode(JSON.stringify({ error: 'failed' })));
      } finally {
        clearInterval(keepAlive);
        controller.close();
      }
    }
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export default async (req) => {
  const p = provider();
  if (req.method === 'GET') return json({ ok: !!p, provider: p?.name || null, model: p?.models?.[0] || null });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!p) return json({ error: 'no-key' }, 503);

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

  if (globalThis.Deno) return streamed(rewrite(p, input)); // Edge Functions работают на Deno
  const result = await rewrite(p, input);
  return json(result, result.story ? 200 : 502);
};
