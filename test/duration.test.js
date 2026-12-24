const test = require('node:test');
const assert = require('node:assert');
const { formatTime, parseQuickAdd, parseDuration, describeDuration, splitDuration } = require('../controller/controller/lib/duration.ts');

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

test('quick add reads a name and a time from each line', () => {
  const read = (line) => Object.values(parseQuickAdd(line)[0]);
  assert.deepStrictEqual(read('Worship 20m'), ['Worship', 1200]);
  assert.deepStrictEqual(read('Sermon - 1h 30m'), ['Sermon', 5400]);
  assert.deepStrictEqual(read('2. Offering 5:00'), ['Offering', 300]);
  assert.deepStrictEqual(read('Prayer 7'), ['Prayer', 420]);
  assert.deepStrictEqual(read('Announcements'), ['Announcements', 300]);
  assert.deepStrictEqual(read('90s'), ['Untitled timer', 90]);
  assert.strictEqual(parseQuickAdd('A 1m\n\n  B 2m\n').length, 2);
});
