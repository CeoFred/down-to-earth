const test = require('node:test');
const assert = require('node:assert');
const { formatTime, parseDuration, describeDuration, splitDuration } = require('../controller/controller/lib/duration.ts');

test('time shows hours only when there are any', () => {
  assert.strictEqual(formatTime(65000), '01:05');
  assert.strictEqual(formatTime(3600000), '1:00:00');
  assert.strictEqual(formatTime(-5425000), '1:30:25');
});

test('written durations are understood', () => {
  assert.strictEqual(parseDuration('1:30:00'), 5400);
  assert.strictEqual(parseDuration('1:30'), 90);
  assert.strictEqual(parseDuration('1h30m'), 5400);
  assert.strictEqual(parseDuration(' 90M '), 5400);
  assert.strictEqual(parseDuration('45s'), 45);
  for (const junk of ['', '90', 'abc', '1:2:3:4', 'h']) assert.strictEqual(parseDuration(junk), null);
});

test('durations split and read back', () => {
  assert.deepStrictEqual(splitDuration(5425), { hours: 1, minutes: 30, seconds: 25 });
  assert.strictEqual(describeDuration(5400), '1h 30m');
  assert.strictEqual(describeDuration(0), '0s');
});
