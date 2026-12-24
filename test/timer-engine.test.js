const test = require('node:test');
const assert = require('node:assert');
const { createTimerEngine } = require('../timer-engine');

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

test('after the last item the timer goes idle and says the show ended', () => {
  const { timer, pass } = setup({ autoAdvance: true });
  timer.start(1000, null, 1);
  pass(2000);
  const state = timer.getState();
  assert.strictEqual(state.isRunning, false);
  assert.strictEqual(state.currentPlaylistIndex, -1);
  assert.strictEqual(state.showEnded, true);
  timer.reset();
  assert.strictEqual(timer.getState().showEnded, false);
});

test('without the transition screen the next item starts at once', () => {
  const { timer, pass } = setup({ autoAdvance: true, show: { showTransition: false } });
  timer.start(1000, null, 0);
  pass(1000);
  assert.strictEqual(timer.getState().currentPlaylistIndex, 1);
  assert.strictEqual(timer.getState().transition, null);
});

test('a timer outside the playlist never starts it', () => {
  const { timer, events, pass } = setup({ autoAdvance: true });
  timer.start(1000);
  pass(20000);
  assert.strictEqual(timer.getState().isOvertime, true);
  assert.deepStrictEqual(events.advanced, []);
});

test('the running item is followed through reorders, removal and undo', () => {
  const items = ['A', 'B', 'C'].map((id) => ({ id, title: id, minutes: 1, seconds: 0 }));
  const [a, b, c] = items;
  const { timer } = setup({ playlists: items });
  const position = (playlists) => {
    timer.playlistChanged(playlists);
    return timer.getState().currentPlaylistIndex;
  };
  timer.start(60000, null, 1);
  assert.strictEqual(position([b, a, c]), 0);
  assert.strictEqual(position([c, a, b]), 2);
  assert.strictEqual(position([c, a]), -1);
  assert.strictEqual(timer.getState().isRunning, true);
  assert.strictEqual(position([c, b, a]), 1);
});

test('the start delay holds the countdown, then counts from when it ended', () => {
  const { timer, pass } = setup({ startDelaySec: 3 });
  timer.start(10000);
  pass(2000);
  assert.strictEqual(timer.getState().isStarting, true);
  assert.strictEqual(timer.getState().startsInMs, 1000);
  assert.strictEqual(timer.getState().remainingMs, 10000);
  pass(2000);
  assert.strictEqual(timer.getState().isStarting, false);
  assert.strictEqual(timer.getState().remainingMs, 9000);
});

test('pausing holds the start delay and reset cancels it', () => {
  const { timer, pass } = setup({ startDelaySec: 5 });
  timer.start(10000);
  pass(2000);
  timer.pause();
  pass(10000);
  timer.resume();
  assert.strictEqual(timer.getState().startsInMs, 3000);
  timer.reset();
  assert.strictEqual(timer.getState().isStarting, false);
});

test("a playlist item's own delay wins, including no delay", () => {
  const playlists = [{ title: 'A', minutes: 1, seconds: 0, delaySec: 0 }, { title: 'B', minutes: 1, seconds: 0, delaySec: 8 }];
  const { timer } = setup({ startDelaySec: 3, playlists: [...playlists, { title: 'C', minutes: 1, seconds: 0 }] });
  timer.start(60000, null, 2);
  assert.strictEqual(timer.getState().isStarting, false);
  timer.start(60000);
  assert.strictEqual(timer.getState().startsInMs, 3000);
  timer.start(60000, null, 0);
  assert.strictEqual(timer.getState().isStarting, false);
  timer.start(60000, null, 1);
  assert.strictEqual(timer.getState().startsInMs, 8000);
});

test('advancing uses hours and the next item delay', () => {
  const playlists = [{ title: 'A', minutes: 0, seconds: 1 }, { title: 'B', hours: 2, minutes: 0, seconds: 0, delaySec: 30 }];
  const { timer, pass } = setup({ autoAdvance: true, playlists });
  timer.start(1000, null, 0);
  pass(20000);
  assert.strictEqual(timer.getState().totalMs, 7200000);
  assert.strictEqual(timer.getState().isStarting, true);
});

test('the time between items is configurable, and can be held or skipped', () => {
  const settings = { autoAdvance: true, show: { transitionSec: 30 } };
  const { timer, pass } = setup(settings);
  timer.start(1000, null, 0);
  pass(11000);
  assert.strictEqual(timer.getState().transition.remainingMs, 20000);

  timer.toggleHold();
  pass(60000);
  assert.strictEqual(timer.getState().currentPlaylistIndex, 0);
  assert.strictEqual(timer.getState().transition.remainingMs, 20000);
  timer.toggleHold();
  pass(5000);
  assert.strictEqual(timer.getState().transition.remainingMs, 15000);

  timer.skipTransition();
  assert.strictEqual(timer.getState().currentPlaylistIndex, 1);
  assert.strictEqual(timer.getState().transition, null);
});
