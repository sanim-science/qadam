import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTemplates, buildTemplate, resolveStory, features, startSpot } from '../js/generator.js';
import { validateStory, mergeRewrite } from '../js/validate.js';

const profile = { name: 'Әлихан', age: 8, speech: 'words', fears: ['bell', 'injection', 'touch'], calmers: ['headphones'], interests: ['cars'] };

test('для школы и врача собираются три сценария, и все проходят проверку', () => {
  for (const sit of ['school', 'doctor']) {
    const ts = buildTemplates(sit, profile);
    assert.equal(ts.length, 3);
    for (const t of ts) {
      assert.deepEqual(validateStory(t, { template: true }), [], `${t.id} шаблон`);
      const s = resolveStory(t, profile);
      assert.deepEqual(validateStory(s), [], `${t.id} готовая`);
    }
  }
});

test('подстановки: имя, наушники, машинка, «Привет» для речи словами', () => {
  const s = resolveStory(buildTemplate('school', 'usual', profile), profile);
  const all = JSON.stringify(s);
  assert.match(all, /Привет, Әлихан!/);
  assert.match(all, /могу надеть наушники/);
  assert.match(all, /Говорю «Привет»/);
  assert.ok(!/\{\w+\}/.test(all));
  const d = resolveStory(buildTemplate('doctor', 'usual', profile), profile);
  assert.match(JSON.stringify(d), /играю с машинкой/);
  assert.match(JSON.stringify(d), /сначала спрашивает разрешения/);
});

test('страх звонка добавляет карточку спокойствия, страх укола — шаг про укол', () => {
  const s = buildTemplate('school', 'usual', profile);
  assert.ok(s.steps.some(x => x.calm === 'headphones'));
  const plain = buildTemplate('school', 'usual', { ...profile, fears: [] });
  assert.ok(!plain.steps.some(x => x.calm));
  assert.ok(buildTemplate('doctor', 'calm', profile).steps.some(x => x.tags?.includes('injection')));
  assert.ok(!buildTemplate('doctor', 'calm', { ...profile, fears: [] }).steps.some(x => x.tags?.includes('injection')));
});

test('ребёнок без речи здоровается жестом или карточкой', () => {
  const s = buildTemplate('school', 'usual', { ...profile, speech: 'none' });
  const greet = s.steps.find(x => x.say).choice.options.map(o => o.id);
  assert.deepEqual(greet, ['wave', 'card']);
});

test('без имени — «малыш», без учителя — «твой учитель»', () => {
  const s = resolveStory(buildTemplate('school', 'usual', {}), {});
  assert.match(JSON.stringify(s), /Привет, малыш! Я — твой учитель/);
  assert.deepEqual(features({}).speech, 'phrases');
});

test('проверка ловит обещание «не больно», пустой текст и лишние подстановки', () => {
  const t = buildTemplate('doctor', 'usual', profile);
  const bad = structuredClone(t);
  bad.steps[3].text.ru = 'Это совсем не больно.';
  assert.ok(validateStory(bad, { template: true }).some(e => /запрещённая/.test(e)));
  bad.steps[3].text.ru = '';
  assert.ok(validateStory(bad, { template: true }).some(e => /пусто/.test(e)));
  const s = resolveStory(t, profile);
  s.steps[0].text.kk += ' {secret}';
  assert.ok(validateStory(s).some(e => /подстановка/.test(e)));
});

test('ответ ИИ применяется только к тем же шагам, а плохой ответ отбрасывается', () => {
  const t = buildTemplate('school', 'usual', profile);
  const good = { steps: [{ id: 's1', text: { kk: 'Бүгін — мектеп. Анам қасымда.', ru: 'Сегодня школа. Мама рядом.' } }, { id: 'zzz', text: { kk: 'x', ru: 'y' } }] };
  const r = mergeRewrite(t, good);
  assert.equal(r.applied, 1);
  assert.equal(r.story.steps[0].text.ru, 'Сегодня школа. Мама рядом.');
  assert.equal(r.story.steps.length, t.steps.length);
  const evil = { steps: [{ id: 's1', text: { kk: 'Ауырмайды', ru: 'Не больно {hack}' } }] };
  const r2 = mergeRewrite(t, evil);
  assert.equal(r2.applied, 0);
  assert.equal(r2.story, t);
});

test('аватар начинает со входа сцены, а внутри сцены — с прошлой точки', () => {
  const t = buildTemplate('school', 'usual', profile);
  assert.equal(startSpot(t.steps, 0), 'start');
  const desk = t.steps.findIndex(x => x.at === 'desk');
  assert.equal(startSpot(t.steps, desk), 'teacher');
});

test('вычитанный текст (lock) ИИ не переписывает, а «маған қиын» — только если ребёнку трудно со звонком', async () => {
  const { buildTemplate } = await import('../js/generator.js');
  const { mergeRewrite, validateStory } = await import('../js/validate.js');
  const { demoProfile, emptyProfile } = await import('../js/state.js');
  const hard = buildTemplate('school', 'usual', demoProfile());
  const bell = hard.steps.find(s => s.tags?.includes('bell'));
  assert.ok(bell.lock);
  assert.match(bell.text.kk, /Маған қиын/);
  const easy = buildTemplate('school', 'usual', { ...emptyProfile(), name: 'А', fears: [] });
  assert.doesNotMatch(easy.steps.find(s => s.tags?.includes('bell')).text.kk, /Маған қиын/);
  assert.deepEqual(validateStory(hard, { template: true }), []);
  const rewrite = { id: hard.id, steps: hard.steps.map(s => ({ id: s.id, text: { kk: s.text.kk + ' Иә.', ru: s.text.ru + ' Да.' } })) };
  const merged = mergeRewrite(hard, rewrite);
  assert.equal(merged.story.steps.find(s => s.id === bell.id).text.kk, bell.text.kk);
  assert.notEqual(merged.story.steps[0].text.kk, hard.steps[0].text.kk);
});
