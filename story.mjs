// Запасной путь: та же логика как обычная функция Netlify (/.netlify/functions/story).
// Основной путь — Edge Function /api/story: у неё больше времени на ответ Gemini.
export { default } from '../edge-functions/story.js';
