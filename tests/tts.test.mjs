// Проверка функции озвучки ElevenLabs без настоящего API: fetch подменяется.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import tts from '../netlify/edge-functions/tts.js';
import fallback from '../netlify/functions/tts.mjs';

const post = (body, origin = 'https://qadam-platform.netlify.app') =>
  new Request('https://qadam-platform.netlify.app/api/tts', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const mp3 = () => new Response(new Uint8Array(2000), { status: 200, headers: { 'content-type': 'audio/mpeg' } });

beforeEach(() => {
  for (const k of ['ELEVENLABS_API_KEY', 'ELEVENLABS_MODEL', 'ELEVENLABS_VOICE_ID', 'ELEVENLABS_VOICE_ID_KK', 'ELEVENLABS_VOICE_ID_RU']) delete process.env[k];
});

test('GET says whether the voice is connected', async () => {
  let r = await tts(new Request('https://x/api/tts'));
  assert.equal((await r.json()).ok, false);
  process.env.ELEVENLABS_API_KEY = 'k';
  r = await tts(new Request('https://x/api/tts'));
  assert.deepEqual(await r.json(), { ok: true, provider: 'elevenlabs', model: 'eleven_v4_turbo' });
  assert.equal(fallback, tts);
});

test('POST: key in xi-api-key, Kazakh language code, voice per language, audio back', async () => {
  process.env.ELEVENLABS_API_KEY = 'secret';
  process.env.ELEVENLABS_VOICE_ID_KK = 'kkVoice';
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push({ url, init }); return mp3(); };
  const r = await tts(post({ text: 'Сәлем, Әлихан!', lang: 'kk' }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'audio/mpeg');
  assert.equal((await r.arrayBuffer()).byteLength, 2000);
  assert.match(sent[0].url, /\/v1\/text-to-speech\/kkVoice\?output_format=mp3_44100_64$/);
  assert.equal(sent[0].init.headers['xi-api-key'], 'secret');
  const body = JSON.parse(sent[0].init.body);
  assert.equal(body.model_id, 'eleven_v4_turbo');
  assert.equal(body.language_code, 'kk');
  assert.equal(body.text, 'Сәлем, Әлихан!');
});

test('unknown voice moves to the next one; rejected settings retry without them', async () => {
  process.env.ELEVENLABS_API_KEY = 'k';
  process.env.ELEVENLABS_VOICE_ID = 'gone';
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ voice: url.split('/').pop().split('?')[0], settings: !!body.voice_settings });
    if (url.includes('/gone?')) return new Response('{"detail":"voice not found"}', { status: 404 });
    if (body.voice_settings) return new Response('{"detail":"bad settings"}', { status: 422 });
    return mp3();
  };
  const r = await tts(post({ text: 'Привет', lang: 'ru' }));
  assert.equal(r.status, 200);
  assert.deepEqual(calls, [
    { voice: 'gone', settings: true },
    { voice: 'EXAVITQu4vr4xnSDxMaL', settings: true },
    { voice: 'EXAVITQu4vr4xnSDxMaL', settings: false }
  ]);
});

test('refuses other sites, empty or too long text, and reports a spent quota', async () => {
  process.env.ELEVENLABS_API_KEY = 'k';
  let r = await tts(post({ text: 'Привет', lang: 'ru' }, 'https://evil.example'));
  assert.equal(r.status, 403);
  r = await tts(post({ text: '', lang: 'ru' }));
  assert.equal(r.status, 400);
  r = await tts(post({ text: 'а'.repeat(401), lang: 'ru' }));
  assert.equal(r.status, 400);
  globalThis.fetch = async () => new Response('{"detail":"quota_exceeded"}', { status: 401 });
  r = await tts(post({ text: 'Привет', lang: 'ru' }));
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error, 'elevenlabs 401');
});
