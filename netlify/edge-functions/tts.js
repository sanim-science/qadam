// Живой голос для историй: озвучка фразы через ElevenLabs (казахский и русский).
// Ключ — в переменной окружения ELEVENLABS_API_KEY, в браузер он не попадает.
// Голос можно выбрать в библиотеке ElevenLabs и задать ELEVENLABS_VOICE_ID
// (или отдельно ELEVENLABS_VOICE_ID_KK и ELEVENLABS_VOICE_ID_RU).

export const config = { path: '/api/tts' };

const env = key => globalThis.Netlify?.env?.get?.(key) ?? globalThis.process?.env?.[key];
const uniq = list => [...new Set(list.filter(Boolean))];
const MODELS = () => uniq([env('ELEVENLABS_MODEL'), 'eleven_v4_turbo', 'eleven_v3']);
const VOICES = lang => uniq([env(`ELEVENLABS_VOICE_ID_${lang.toUpperCase()}`), env('ELEVENLABS_VOICE_ID'), 'EXAVITQu4vr4xnSDxMaL', 'JBFqnCBsd6RMkjVDRZzb']);
const MAX_TEXT = 400;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// Чужие сайты не должны тратить кредиты: принимаем запросы только со своей страницы.
function sameSite(req) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === new URL(req.url).host; } catch { return false; }
}

async function synth(key, voice, model, text, lang, withSettings) {
  const body = {
    text,
    model_id: model,
    ...(withSettings ? { language_code: lang, voice_settings: { stability: 0.6, similarity_boost: 0.75, speed: 0.92 } } : {})
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      return { status: r.status, detail: detail.slice(0, 300) };
    }
    return { audio: await r.arrayBuffer() };
  } catch (e) {
    return { status: 0, detail: e?.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}

export default async (req) => {
  const key = env('ELEVENLABS_API_KEY');
  if (req.method === 'GET') return json({ ok: !!key, provider: key ? 'elevenlabs' : null, model: MODELS()[0] });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!key) return json({ error: 'no-key' }, 503);
  if (!sameSite(req)) return json({ error: 'forbidden' }, 403);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad-json' }, 400); }
  const text = String(body?.text || '').trim();
  const lang = body?.lang === 'kk' ? 'kk' : 'ru';
  if (!text || text.length > MAX_TEXT) return json({ error: 'bad-text' }, 400);

  let last = null;
  // Перебор: голос не найден (404) — следующий голос; модель или настройки не подошли (400/422) — проще запрос, потом другая модель.
  for (const voice of VOICES(lang)) {
    for (const model of MODELS()) {
      for (const withSettings of [true, false]) {
        const res = await synth(key, voice, model, text, lang, withSettings);
        if (res.audio) {
          return new Response(res.audio, { status: 200, headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=31536000', 'X-Voice-Model': model } });
        }
        last = res;
        if (![400, 422].includes(res.status)) break;
      }
      if (last?.status === 404 || [401, 402, 429].includes(last?.status) || last?.status === 0) break;
    }
    if (last?.status !== 404) break;
  }
  return json({ error: `elevenlabs ${last?.status ?? 'failed'}`, detail: last?.detail }, 502);
};
