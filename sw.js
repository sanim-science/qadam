// Офлайн-кэш оболочки приложения. ИИ-функцию не кэшируем.
const CACHE = 'qadam-v11';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/ai.js', 'js/audio.js', 'js/avatar.js', 'js/db.js', 'js/generator.js', 'js/i18n.js',
  'js/library.js', 'js/player.js', 'js/scenes.js', 'js/people.js', 'js/state.js', 'js/ui.js', 'js/validate.js',
  'js/screens/common.js', 'js/screens/home.js', 'js/screens/profile.js', 'js/screens/stories.js',
  'js/screens/play.js', 'js/screens/voice.js', 'js/screens/print.js',
  ...['school_entrance', 'cloakroom', 'classroom', 'corridor', 'toilet', 'canteen', 'home_end',
    'clinic_reception', 'waiting_room', 'doctor_office', 'exam'].map(id => `img/scenes/${id}.webp`),
  ...['mom', 'teacher_f', 'teacher_m', 'doctor_f', 'doctor_m', 'nurse', 'boy_1', 'boy_2', 'boy_3', 'boy_4',
    'girl_1', 'girl_2', 'girl_3', 'girl_4'].map(id => `img/people/${id}.webp`)
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Сначала сеть (чтобы обновления приходили сразу), без сети — кэш.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/.netlify/') || url.pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
