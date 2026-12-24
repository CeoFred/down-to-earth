const test = require('node:test');
const assert = require('node:assert');
const { normalizeAttention, DEFAULT_ATTENTION } = require('../attention');

test('uses the saved settings, then what was asked for', () => {
  assert.deepStrictEqual(normalizeAttention(), DEFAULT_ATTENTION);
  const options = normalizeAttention({ effect: 'glow' }, { area: 'screen', effect: 'flash' });
  assert.strictEqual(options.area, 'screen');
  assert.strictEqual(options.effect, 'glow');
});

test('keeps values within limits', () => {
  assert.strictEqual(normalizeAttention({ durationSec: 500 }).durationSec, 30);
  assert.strictEqual(normalizeAttention({ durationSec: 0 }).durationSec, 0);
  assert.strictEqual(normalizeAttention({ area: 'roof', color: 'red' }).area, 'timer');
  assert.strictEqual(normalizeAttention({ color: 'red' }).color, '#ffffff');
});
