// Проверка серверной функции без настоящего Gemini: fetch подменяется.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/story.mjs';
import edge, { parseModelJson } from '../netlify/edge-functions/story.js';
import { buildTemplate, features } from '../js/generator.js';
import { slimTemplate } from '../js/ai.js';
import { mergeRewrite } from '../js/validate.js';
import { demoProfile } from '../js/state.js';

const profile = demoProfile();
const tpl = buildTemplate('school', 'usual', profile);

function geminiReply(story) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(story) }] } }] }), { status: 200 });
}
const post = body => new Request('https://x/.netlify/functions/story', { method: 'POST', body: JSON.stringify(body) });

test('GET reports whether the key is configured', async () => {
  delete process.env.GEMINI_API_KEY;
  let r = await handler(new Request('https://x/', { method: 'GET' }));
  assert.equal((await r.json()).ok, false);
  process.env.GEMINI_API_KEY = 'test-key';
  r = await handler(new Request('https://x/', { method: 'GET' }));
  assert.equal((await r.json()).ok, true);
});

test('POST sends no child name and returns a story the client can merge', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url, init });
    const input = JSON.parse(JSON.parse(init.body).contents[0].parts[0].text);
    const story = { id: input.story.id, steps: input.story.steps.map(s => ({ ...s, text: { kk: s.text.kk, ru: s.text.ru + ' Я спокоен.' } })) };
    return geminiReply(story);
  };
  const body = { features: features(profile), story: slimTemplate(tpl) };
  assert.ok(!JSON.stringify(body).includes(profile.name), 'name must not leave the device');
  const r = await handler(post(body));
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].init.headers['x-goog-api-key'], 'test-key');
  assert.ok(!sent[0].url.includes('test-key'), 'key goes in a header, not the URL');
  const merged = mergeRewrite(tpl, j.story);
  assert.deepEqual(merged.errors, []);
  assert.ok(merged.applied > 0);
  assert.match(merged.story.steps[0].text.ru, /Я спокоен\.$/);
});

test('falls back to the next model when one is not found', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'missing-model';
  const urls = [];
  globalThis.fetch = async url => {
    urls.push(url);
    if (url.includes('missing-model')) return new Response(JSON.stringify({ error: { message: 'not found' } }), { status: 404 });
    return geminiReply({ id: tpl.id, steps: [] });
  };
  const r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 200);
  assert.equal(urls.length, 2);
  delete process.env.GEMINI_MODEL;
});

test('rejects bad input and reports upstream errors', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  let r = await handler(new Request('https://x/', { method: 'POST', body: 'not json' }));
  assert.equal(r.status, 400);
  r = await handler(post({ story: { steps: new Array(20).fill({}) } }));
  assert.equal(r.status, 400);
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'quota' } }), { status: 429 });
  r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 502);
});

test('edge and regular function share one handler; model JSON in code fences parses', async () => {
  assert.equal(edge, handler);
  assert.deepEqual(parseModelJson('```json\n{"id":"x","steps":[]}\n```'), { id: 'x', steps: [] });
});

test('retries with another output format when the API rejects the request shape (400)', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  const configs = [];
  globalThis.fetch = async (url, init) => {
    const cfg = JSON.parse(init.body).generationConfig;
    configs.push(cfg);
    if (cfg.responseJsonSchema) return new Response(JSON.stringify({ error: { message: 'Unknown name "responseJsonSchema"' } }), { status: 400 });
    return geminiReply({ id: tpl.id, steps: [] });
  };
  const r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 200);
  assert.equal(configs.length, 2);
  assert.ok(configs[1].responseFormat);
});
