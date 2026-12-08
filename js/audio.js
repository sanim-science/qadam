// Звук истории: сначала голос мамы (если записан), иначе синтез речи браузера.
// Казахского синтеза во многих браузерах нет — тогда просто показываем текст.
import { getVoice } from './state.js';

let current = null; // { audio?, url?, cancel }

export function stopAudio() {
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

// Проиграть фразу: key — ключ записи голоса мамы, text — запасной текст для синтеза.
export async function say({ key, text, lang, rate = 0.9 }) {
  stopAudio();
  let blob = null;
  try { blob = key ? await getVoice(key) : null; } catch { blob = null; }
  if (blob) return playBlob(blob);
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
