// Проверка серверной функции без настоящих Claude и Gemini: fetch подменяется.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/story.mjs';
import edge, { parseModelJson } from '../netlify/edge-functions/story.js';
import { buildTemplate, features } from '../js/generator.js';
import { slimTemplate } from '../js/ai.js';
import { mergeRewrite } from '../js/validate.js';
import { demoProfile } from '../js/state.js';

const profile = demoProfile();
const tpl = buildTemplate('school', 'usual', profile);
const post = body => new Request('https://x/api/story', { method: 'POST', body: JSON.stringify(body) });
const calm = input => ({ id: input.story.id, steps: input.story.steps.map(s => ({ ...s, text: { kk: s.text.kk, ru: s.text.ru + ' Я спокоен.' } })) });

beforeEach(() => {
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'GEMINI_API_KEY', 'GEMINI_MODEL']) delete process.env[k];
  delete globalThis.Deno;
});

const claudeReply = (story, extra = {}) => new Response(JSON.stringify({
  content: [{ type: 'text', text: JSON.stringify(story) }], stop_reason: 'end_turn', ...extra
}), { status: 200 });
const geminiReply = story => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(story) }] } }] }), { status: 200 });

test('GET says which AI is connected; Claude wins when both keys are set', async () => {
  let r = await handler(new Request('https://x/', { method: 'GET' }));
  assert.deepEqual(await r.json(), { ok: false, provider: null, model: null });
  process.env.GEMINI_API_KEY = 'g';
  r = await handler(new Request('https://x/', { method: 'GET' }));
  assert.equal((await r.json()).provider, 'gemini');
  process.env.ANTHROPIC_API_KEY = 'c';
  r = await handler(new Request('https://x/', { method: 'GET' }));
  const j = await r.json();
  assert.equal(j.provider, 'claude');
  assert.equal(j.model, 'claude-sonnet-5-5');
});

test('Claude: key in header, JSON schema in output_config, no child name, result merges', async () => {
  process.env.ANTHROPIC_API_KEY = 'test-key';
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url, init });
    const body = JSON.parse(init.body);
    return claudeReply(calm(JSON.parse(body.messages[0].content)));
  };
  const req = { features: features(profile), story: slimTemplate(tpl) };
  assert.ok(!JSON.stringify(req).includes(profile.name), 'name must not leave the device');
  const r = await handler(post(req));
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.provider, 'claude');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(sent[0].init.headers['x-api-key'], 'test-key');
  assert.equal(sent[0].init.headers['anthropic-version'], '2023-06-01');
  const body = JSON.parse(sent[0].init.body);
  assert.equal(body.model, 'claude-sonnet-5-5');
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.equal(body.output_config.format.schema.additionalProperties, false);
  assert.equal(body.output_config.format.schema.properties.steps.items.properties.text.additionalProperties, false);
  const merged = mergeRewrite(tpl, j.story);
  assert.deepEqual(merged.errors, []);
  assert.match(merged.story.steps[0].text.ru, /Я спокоен\.$/);
});

test('Claude: a 400 retries without the schema, a 404 or 529 moves to Haiku', async () => {
  process.env.ANTHROPIC_API_KEY = 'k';
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ model: body.model, schema: !!body.output_config });
    if (body.model === 'claude-sonnet-5-5' && body.output_config) return new Response(JSON.stringify({ error: { message: 'output_config: unknown field' } }), { status: 400 });
    if (body.model === 'claude-sonnet-5-5') return new Response(JSON.stringify({ error: { message: 'overloaded' } }), { status: 529 });
    return claudeReply(calm(JSON.parse(body.messages[0].content)));
  };
  const r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).model, 'claude-haiku-5-5');
  assert.deepEqual(calls, [
    { model: 'claude-sonnet-5-5', schema: true },
    { model: 'claude-sonnet-5-5', schema: false },
    { model: 'claude-haiku-5-5', schema: true }
  ]);
});

test('Claude: a cut-off answer or a bad key is reported, not merged', async () => {
  process.env.ANTHROPIC_API_KEY = 'k';
  globalThis.fetch = async () => claudeReply({ id: 'x', steps: [] }, { stop_reason: 'max_tokens' });
  let r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 502);
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'invalid x-api-key' } }), { status: 401 });
  r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error, 'claude 401');
});

test('Edge runtime answers as a stream: leading spaces, then the JSON', async () => {
  process.env.ANTHROPIC_API_KEY = 'k';
  globalThis.Deno = {};
  globalThis.fetch = async (url, init) => claudeReply(calm(JSON.parse(JSON.parse(init.body).messages[0].content)));
  const r = await edge(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 200);
  const text = await r.text();
  assert.match(text, /^\s+\{/);
  assert.equal(JSON.parse(text).provider, 'claude');
});

test('Gemini still works when it is the only key', async () => {
  process.env.GEMINI_API_KEY = 'g';
  const urls = [];
  globalThis.fetch = async (url, init) => {
    urls.push(url);
    assert.equal(init.headers['x-goog-api-key'], 'g');
    const input = JSON.parse(JSON.parse(init.body).contents[0].parts[0].text);
    return geminiReply(calm(input));
  };
  const r = await handler(post({ features: {}, story: slimTemplate(tpl) }));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).provider, 'gemini');
  assert.match(urls[0], /gemini-3\.8-flash:generateContent$/);
});

test('rejects bad input; edge and regular function share one handler; fenced JSON parses', async () => {
  process.env.ANTHROPIC_API_KEY = 'k';
  let r = await handler(new Request('https://x/', { method: 'POST', body: 'not json' }));
  assert.equal(r.status, 400);
  r = await handler(post({ story: { steps: new Array(20).fill({}) } }));
  assert.equal(r.status, 400);
  assert.equal(edge, handler);
  assert.deepEqual(parseModelJson('```json\n{"id":"x","steps":[]}\n```'), { id: 'x', steps: [] });
});
