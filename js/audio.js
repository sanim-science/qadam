// Звук истории: сначала голос мамы (если записан), потом живой голос ElevenLabs
// (если подключён и не выключен в анкете), и только потом синтез речи браузера.
// Озвучку ElevenLabs храним на телефоне: каждая фраза запрашивается один раз.
import { getVoice, state } from './state.js';
import { idbGet, idbSet } from './db.js';

let current = null; // { audio?, url?, cancel }
let sayId = 0;      // номер последней фразы: устаревший ответ сети не должен заиграть

export function stopAudio() {
  sayId++;
  if (!current) return;
  try { current.cancel(); } catch { /* уже остановлено */ }
  current = null;
}

function voiceFor(lang) {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  const want = lang === 'kk' ? ['kk'] : ['ru'];
  return voices.find(v => want.some(w => v.lang?.toLowerCase().startsWith(w))) || null;
}

export function canSynthesize(lang) {
  return !!(window.speechSynthesis && voiceFor(lang));
}

function speak(text, lang, rate) {
  return new Promise(resolve => {
    const v = voiceFor(lang);
    if (!window.speechSynthesis || !v || !text) return resolve('none');
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = rate; u.pitch = 1;
    u.onend = () => resolve('tts');
    u.onerror = () => resolve('none');
    current = { cancel: () => { window.speechSynthesis.cancel(); resolve('stopped'); } };
    window.speechSynthesis.speak(u);
  });
}

function playBlob(blob) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    const done = how => { URL.revokeObjectURL(url); resolve(how); };
    audio.onended = () => done('voice');
    audio.onerror = () => done('none');
    current = { audio, cancel: () => { audio.pause(); done('stopped'); } };
    audio.play().catch(() => done('none'));
  });
}

// ——— Живой голос (ElevenLabs через /api/tts) ———
const TTS_ENDPOINTS = ['/api/tts', '/.netlify/functions/tts'];
let ttsEndpoint;
let ttsChecking = null;

export function aiVoiceAvailable() {
  if (ttsEndpoint !== undefined) return Promise.resolve(!!ttsEndpoint);
  ttsChecking ||= (async () => {
    let found = null;
    for (const url of TTS_ENDPOINTS) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);
        const r = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
        clearTimeout(timer);
        if (r.ok && (r.headers.get('content-type') || '').includes('json') && (await r.json())?.ok) { found = url; break; }
      } catch { /* нет функции — пробуем следующую */ }
    }
    ttsEndpoint = found;
    return !!found;
  })();
  return ttsChecking;
}

const aiVoiceOn = () => state.profile?.aiVoice !== false;

// Короткий хеш текста для ключа кэша (FNV-1a).
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
const ttsKey = (text, lang) => `tts:${lang}:${hash(text)}:${text.length}`;

const inflight = new Map(); // одна и та же фраза запрашивается один раз, даже если её ждут двое

async function aiVoiceBlob(text, lang, opts = {}) {
  if (!text || !aiVoiceOn()) return null;
  const key = ttsKey(text, lang);
  if (!inflight.has(key)) inflight.set(key, fetchVoice(text, lang, key, opts).finally(() => inflight.delete(key)));
  return inflight.get(key);
}

async function fetchVoice(text, lang, key, { timeoutMs = 9000 } = {}) {
  try { const cached = await idbGet(key); if (cached) return cached; } catch { /* нет кэша */ }
  if (!(await aiVoiceAvailable())) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const r = await fetch(ttsEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }), signal: ctrl.signal });
    clearTimeout(timer);
    if (!r.ok || !(r.headers.get('content-type') || '').includes('audio')) return null;
    const blob = await r.blob();
    if (blob.size < 500) return null;
    idbSet(key, blob).catch(() => {});
    return blob;
  } catch {
    return null;
  }
}

// Озвучить фразы истории заранее, по одной, пока ребёнок смотрит начало.
export async function prefetchVoice(texts, lang) {
  if (!aiVoiceOn() || !(await aiVoiceAvailable())) return;
  for (const text of texts) {
    if (text) await aiVoiceBlob(text, lang, { timeoutMs: 20000 });
  }
}

// Проиграть фразу: key — ключ записи голоса мамы, text — текст для живого голоса или синтеза.
export async function say({ key, text, lang, rate = 0.9 }) {
  stopAudio();
  const my = sayId;
  let blob = null;
  try { blob = key ? await getVoice(key) : null; } catch { blob = null; }
  if (my !== sayId) return 'stopped';
  if (blob) return playBlob(blob);
  const ai = await aiVoiceBlob(text, lang);
  if (my !== sayId) return 'stopped';
  if (ai) return playBlob(ai);
  return speak(text, lang, rate);
}

// Голоса синтеза грузятся асинхронно — дождёмся их один раз.
export function warmVoices() {
  return new Promise(resolve => {
    if (!window.speechSynthesis) return resolve();
    if (window.speechSynthesis.getVoices().length) return resolve();
    const t = setTimeout(resolve, 1200);
    window.speechSynthesis.onvoiceschanged = () => { clearTimeout(t); resolve(); };
  });
}

// Запись голоса: start() → stop() возвращает Blob.
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  const mimeType = types.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.start();
  return {
    stop: () => new Promise(resolve => {
      rec.onstop = () => {
        stream.getTracks().forEach(tr => tr.stop());
        resolve(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
      };
      rec.stop();
    })
  };
}

// Один микрофон на всю сессию «записать подряд»: каждая фраза — отдельная запись,
// но без повторного запроса микрофона и без паузы между фразами.
export async function openMic() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  const mimeType = types.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  return {
    record() {
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      const startedAt = Date.now();
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.start();
      let done = null;
      return {
        startedAt,
        stop: () => (done ||= new Promise(resolve => {
          const finish = () => resolve(new Blob(chunks, { type: rec.mimeType || mimeType || 'audio/webm' }));
          if (rec.state === 'inactive') return finish();
          rec.onstop = finish;
          rec.stop();
        }))
      };
    },
    close() { stream.getTracks().forEach(tr => tr.stop()); }
  };
}
