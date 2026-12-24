const test = require('node:test');
const assert = require('node:assert');
const { screenBox, boxed, fitStages } = require('../projector-layout');

test('very wide screens size like 16:9 and tall ones are not sized by height alone', () => {
  assert.deepStrictEqual(screenBox(1920, 1080), { width: 1920, height: 1080 });
  assert.deepStrictEqual(screenBox(3440, 1440), { width: 2560, height: 1440 });
  assert.deepStrictEqual(screenBox(320, 568), { width: 480, height: 400 });
  assert.deepStrictEqual(screenBox(1080, 1920), { width: 1620, height: 1350 });
});

test('screen lengths are read against the box, other units are untouched', () => {
  assert.strictEqual(boxed('min(24vw, 75vh)'), 'min(calc(24 * var(--uvw)), calc(75 * var(--uvh)))');
  assert.strictEqual(boxed('96px'), '96px');
  assert.strictEqual(boxed('1.11vh'), 'calc(1.11 * var(--uvh))');
});

test('notes shrink before the titles, and the digits last', () => {
  const sizes = { title: 100, time: 300, 'notes-content': 200 };
  const fit = (room) =>
    fitStages(Object.keys(sizes), (scales) => Object.keys(sizes).reduce((sum, id) => sum + sizes[id] * scales[id], 0) <= room);
  assert.deepStrictEqual(fit(600), { title: 1, time: 1, 'notes-content': 1 });
  const some = fit(500);
  assert.ok(some['notes-content'] < 1 && some.title === 1 && some.time === 1);
  const more = fit(420);
  assert.ok(more.title < 1 && more.time === 1);
  const tight = fit(100);
  assert.ok(tight.time < 0.55 && 100 * tight.title + 300 * tight.time + 200 * tight['notes-content'] <= 100);
});
