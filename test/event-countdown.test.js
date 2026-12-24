const test = require('node:test');
const assert = require('node:assert');
const { createEventCountdown, findChangeError, parseTarget, TICK_MS } = require('../event-countdown');

// Built from local time, so the tests pass in any time zone.
const NOW = new Date(2026, 11, 24, 23, 59, 0).getTime();
const CHRISTMAS = { id: 'xmas', target: '2026-12-25T00:00' };
const NEW_YEAR = { id: 'ny', target: '2027-01-01T00:00' };

function setup(t, settings = { items: [CHRISTMAS, NEW_YEAR], liveId: 'xmas' }) {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: NOW });
  const updates = [];
  const saved = { ...settings };
  const countdown = createEventCountdown({ getSettings: () => saved, onUpdate: (state) => updates.push(state) });
  countdown.refresh();
  return { countdown, saved, updates };
}

// One at a time, as real ticks would come.
const run = (t, ms) => {
  for (let passed = 0; passed < ms; passed += TICK_MS) t.mock.timers.tick(TICK_MS);
};

test('reads a wall-clock time, and refuses moments that do not exist', () => {
  assert.equal(parseTarget('2026-12-25T00:00'), new Date(2026, 11, 25).getTime());
  assert.equal(parseTarget('2026-12-31T23:59:45'), new Date(2026, 11, 31, 23, 59, 45).getTime());
  for (const bad of ['2027-01-01T00:00:60', '2027-02-30T10:00', '2027-01-01T24:00', '2027-01-01', '', null]) {
    assert.equal(parseTarget(bad), null, String(bad));
  }
});

test('counts down to the live target, one update a second', (t) => {
  const { countdown, updates } = setup(t);
  assert.equal(countdown.getState().phase, 'counting');
  assert.equal(countdown.getState().remainingMs, 60_000);
  run(t, 2000);
  assert.deepEqual(updates.map((state) => state.remainingMs), [60_000, 59_000, 58_000]);
});

test('finishes at zero and says so once', (t) => {
  const { countdown, updates } = setup(t);
  run(t, 65_000);
  assert.equal(countdown.getState().phase, 'finished');
  assert.equal(updates.filter((state) => state.phase === 'finished').length, 1);
});

test('is right straight after the computer wakes from sleep', (t) => {
  const { countdown, saved } = setup(t);
  saved.liveId = 'ny';
  t.mock.timers.setTime(new Date(2026, 11, 31, 23, 0, 0).getTime());
  assert.equal(countdown.getState().remainingMs, 3600_000);
});

test('opens finished when the moment passed while the app was closed', (t) => {
  const { updates } = setup(t, { items: [{ id: 'old', target: '2026-12-01T00:00' }], liveId: 'old' });
  assert.equal(updates.at(-1).phase, 'finished');
});

test('follows changes to the saved settings', (t) => {
  const { countdown, saved, updates } = setup(t);
  run(t, 65_000);

  saved.items = [{ ...CHRISTMAS, target: '2026-12-26T00:00' }, NEW_YEAR];
  countdown.refresh();
  assert.equal(updates.at(-1).phase, 'counting');

  saved.liveId = null;
  countdown.refresh();
  assert.equal(updates.at(-1).phase, 'idle');

  const count = updates.length;
  run(t, 5000);
  assert.equal(updates.length, count);
});

test('goes idle when the live countdown is deleted', (t) => {
  const { countdown, saved } = setup(t);
  saved.items = [NEW_YEAR];
  countdown.refresh();
  assert.equal(countdown.getState().phase, 'idle');
});

test('refuses new times that are missing or in the past', () => {
  const add = (target) => findChangeError({ items: [] }, { items: [{ id: 'a', target }] }, NOW);
  assert.equal(add('2026-12-25T00:00'), null);
  assert.match(add('2026-12-24T23:59'), /future/);
  assert.match(add('soon'), /date and time/);
});

test('allows editing a finished countdown, but not putting it live again', () => {
  const past = { id: 'old', target: '2026-12-01T00:00', label: 'Advent' };
  const previous = { items: [past], liveId: null };
  assert.equal(findChangeError(previous, { items: [{ ...past, label: 'December' }], liveId: null }, NOW), null);
  assert.match(findChangeError(previous, { items: [past], liveId: 'old' }, NOW), /passed/);
  assert.match(findChangeError(previous, { items: [past], liveId: 'gone' }, NOW), /no longer exists/);
});
