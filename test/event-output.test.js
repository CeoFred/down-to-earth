const test = require('node:test');
const assert = require('node:assert');
const { createEventOutput } = require('../event-output');
const { formatRemaining, atZeroScene } = require('../countdown');

const NOW = new Date(2026, 11, 24, 12, 0, 0).getTime();
const CHRISTMAS = { id: 'xmas', target: '2026-12-25T00:00', label: 'until Christmas' };

function setup(saved = {}) {
  const store = { items: [], liveId: null, displayId: null, ndiEnabled: false, ...saved };
  const views = [];
  const calls = { opened: [], closed: 0, ndi: [] };
  let openOn = null;
  const window = {
    open: (id) => { openOn = Number(id); calls.opened.push(openOn); },
    close: () => { openOn = null; calls.closed += 1; },
    toggleFullscreen: () => {},
    keepOnScreen: () => {},
    exists: () => openOn !== null,
    getStatus: () => ({ displayId: openOn, displays: [{ id: 1 }, { id: 2 }, { id: 3 }] }),
  };
  const output = createEventOutput({
    getSaved: () => store,
    save: (patch) => { Object.assign(store, patch); return { ok: true }; },
    window,
    ndi: { setEnabled: (enabled) => calls.ndi.push(enabled) },
    getMainDisplayId: () => 2,
    onView: (view) => views.push(view),
    now: () => NOW,
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
  });
  return { output, store, views, calls };
}

test('shows the number format of the design', () => {
  assert.equal(formatRemaining((7 * 86400 + 4269) * 1000), '7d 01:11:09');
  assert.equal(formatRemaining(4269_000), '01:11:09');
  assert.equal(formatRemaining(669_000), '11:09');
  assert.equal(formatRemaining(400), '00:01');
  assert.equal(formatRemaining(0), '00:00');
});

test('keeps the numbers up unless there is something to show at zero', () => {
  for (const atZero of [undefined, { type: 'none' }, { type: 'image' }, { type: 'video', file: '' }]) {
    assert.equal(atZeroScene(atZero), null);
  }
  assert.equal(atZeroScene({ type: 'text', text: 'Happy New Year' }).text, 'Happy New Year');
  assert.equal(atZeroScene({ type: 'image', file: 'a.png', text: 'Hello' }).media, 'image');
});

test('a looping video stays, and one played once gives way', () => {
  const video = { type: 'video', file: 'a.mp4', text: 'Merry Christmas' };
  assert.equal(atZeroScene({ ...video, loop: true }, true).media, 'video');
  assert.equal(atZeroScene({ ...video, loop: false }).text, '');
  assert.deepEqual(
    ['black', 'text', 'frame'].map((after) => {
      const scene = atZeroScene({ ...video, loop: false, after }, true);
      return [scene.media, scene.text];
    }),
    [[null, ''], [null, 'Merry Christmas'], ['video', '']],
  );
});

test('saving and going live shows the countdown and its words', () => {
  const { output, views } = setup();
  assert.equal(output.update({ items: [CHRISTMAS], liveId: 'xmas' }).ok, true);
  assert.equal(views.at(-1).phase, 'counting');
  assert.equal(views.at(-1).label, 'until Christmas');
  assert.equal(views.at(-1).labelPosition, 'above');
});

test('a refused change saves nothing', () => {
  const { output, store } = setup();
  const result = output.update({ items: [{ id: 'old', target: '2020-01-01T00:00' }] });
  assert.match(result.error, /future/);
  assert.deepEqual(store.items, []);
  assert.equal(output.update({ items: 'nonsense' }).ok, false);
  assert.match(output.update({ liveId: 'gone' }).error, /no longer exists/);
});

test('deleting the live countdown takes it off air', () => {
  const { output, store, views } = setup({ items: [CHRISTMAS], liveId: 'xmas' });
  output.update({ items: [] });
  assert.equal(store.liveId, null);
  assert.equal(views.at(-1).phase, 'idle');
});

test('will not take the main projector display or a missing one', () => {
  const { output, calls, store } = setup();
  assert.match(output.control({ action: 'open', displayId: 2 }).error, /main projector/);
  assert.match(output.control({ action: 'open', displayId: 9 }).error, /not connected/);
  assert.deepEqual(calls.opened, []);
  assert.equal(output.control({ action: 'open', displayId: 3 }).ok, true);
  assert.equal(store.displayId, 3);
  assert.equal(output.occupies(3), true);
});

test('reopens at start-up only where the operator left it', () => {
  const never = setup();
  never.output.start();
  assert.deepEqual(never.calls.opened, []);

  const left = setup({ displayId: 3, ndiEnabled: true });
  left.output.start();
  assert.deepEqual(left.calls.opened, [3]);
  assert.deepEqual(left.calls.ndi, [true]);

  // Quitting keeps the choice; closing the window by command forgets it.
  left.output.stop();
  assert.equal(left.store.displayId, 3);
  left.output.control({ action: 'close' });
  assert.equal(left.store.displayId, null);
});
