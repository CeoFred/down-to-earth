const test = require('node:test');
const assert = require('node:assert');
const { createTimerEngine, getIndexAfterPlaylistChange } = require('../timer-engine');

const PLAYLIST = [
  { title: 'A', notes: 'first', minutes: 0, seconds: 5 },
  { title: 'B', notes: 'second', minutes: 1, seconds: 0, yellowSec: 20 },
];

function setup(settings = {}) {
  let time = 1000000;
  let tick = null;
  const events = { finished: 0, started: [], advanced: [] };
  const timer = createTimerEngine({
    getSettings: () => ({ playlists: PLAYLIST, autoAdvance: false, wrapUp: {}, ...settings }),
    onFinished: () => { events.finished += 1; },
    onStart: (index) => events.started.push(index),
    onAdvance: (item) => events.advanced.push(item.notes),
    now: () => time,
    setIntervalFn: (fn) => { tick = fn; return fn; },
    clearIntervalFn: (handle) => { if (handle === tick) tick = null; },
  });
  const pass = (ms) => {
    for (let elapsed = 0; elapsed < ms; elapsed += 250) {
      time += 250;
      tick?.();
    }
  };
  return { timer, events, pass };
}

test('counts down, finishes once and keeps counting overtime', () => {
  const { timer, events, pass } = setup();
  timer.start(5000);
  pass(3000);
  assert.strictEqual(timer.getState().remainingMs, 2000);
  pass(4000);
  assert.strictEqual(timer.getState().isOvertime, true);
  assert.strictEqual(timer.getState().overtimeMs, 2000);
  assert.strictEqual(events.finished, 1);
});

test('time spent paused does not count', () => {
  const { timer, pass } = setup();
  timer.start(5000);
  pass(1000);
  timer.pause();
  pass(10000);
  timer.resume();
  pass(1000);
  assert.strictEqual(timer.getState().remainingMs, 3000);
});

test('seeking moves the countdown, and past zero means overtime', () => {
  const { timer, pass } = setup();
  timer.start(60000);
  timer.seek(10000);
  pass(1000);
  assert.strictEqual(timer.getState().remainingMs, 9000);
  timer.seek(-3000);
  pass(1000);
  assert.strictEqual(timer.getState().overtimeMs, 4000);
});

test('a playlist item advances after 10 seconds, with its notes and warnings', () => {
  const { timer, events, pass } = setup({ autoAdvance: true });
  timer.start(5000, null, 0);
  pass(15000);
  const state = timer.getState();
  assert.strictEqual(state.currentPlaylistIndex, 1);
  assert.strictEqual(state.totalMs, 60000);
  assert.strictEqual(state.activeWrapUp.yellowMs, 20000);
  assert.deepStrictEqual(events.advanced, ['second']);
  assert.deepStrictEqual(events.started, [0, 1]);
});

test('the last item returns to idle', () => {
  const { timer, pass } = setup({ autoAdvance: true });
  timer.start(1000, null, 1);
  pass(11000);
  assert.strictEqual(timer.getState().isRunning, false);
  assert.strictEqual(timer.getState().currentPlaylistIndex, -1);
});

test('a timer outside the playlist never starts it', () => {
  const { timer, events, pass } = setup({ autoAdvance: true });
  timer.start(1000);
  pass(20000);
  assert.strictEqual(timer.getState().isOvertime, true);
  assert.deepStrictEqual(events.advanced, []);
});

test('the running position follows removals', () => {
  const [a, b] = PLAYLIST;
  const c = { title: 'C', minutes: 2, seconds: 0 };
  assert.strictEqual(getIndexAfterPlaylistChange([a, b, c], [b, c], 2), 1);
  assert.strictEqual(getIndexAfterPlaylistChange([a, b, c], [a, c], 1), -1);
  assert.strictEqual(getIndexAfterPlaylistChange([a, b, c], [a, b], 0), 0);
});
