const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { createOutputWindow } = require('../output-window');

const PRIMARY = { id: 1, label: 'Laptop', bounds: { x: 0, y: 0, width: 1440, height: 900 } };
const EXTERNAL = { id: 2, label: '', bounds: { x: 1440, y: 0, width: 1920, height: 1080 } };

function setup(t, { displays = [PRIMARY, EXTERNAL], live = false } = {}) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const windows = [];
  const statuses = [];
  const state = { displays, live };

  class FakeWindow extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.bounds = { x: options.x, y: options.y, width: options.width, height: options.height };
      this.webContents = {};
      this.visible = options.show !== false;
      this.fullScreen = Boolean(options.fullscreen);
      this.onTop = false;
      this.destroyed = false;
      this.reloads = 0;
      windows.push(this);
    }
    loadFile(page) { this.page = page; }
    isDestroyed() { return this.destroyed; }
    isVisible() { return this.visible; }
    isMinimized() { return false; }
    isFullScreen() { return this.fullScreen; }
    setFullScreen(value) { this.fullScreen = value; }
    setBounds(bounds) { this.bounds = { ...bounds }; }
    getBounds() { return this.bounds; }
    setAlwaysOnTop(value) { this.onTop = value; }
    setVisibleOnAllWorkspaces() {}
    show() { this.visible = true; }
    showInactive() { this.visible = true; }
    moveTop() {}
    focus() {}
    restore() {}
    reload() { this.reloads += 1; }
    destroy() { this.destroyed = true; }
    close() { this.destroyed = true; this.emit('closed'); }
  }

  const screen = {
    getAllDisplays: () => state.displays,
    getPrimaryDisplay: () => PRIMARY,
    getDisplayMatching: (bounds) => state.displays.find((d) => bounds.x >= d.bounds.x && bounds.x < d.bounds.x + d.bounds.width) || PRIMARY,
  };

  const output = createOutputWindow({
    BrowserWindow: FakeWindow,
    screen,
    page: 'page.html',
    preload: 'preload.js',
    isLive: () => state.live,
    onStatus: (status) => statuses.push(status),
    platform: 'darwin',
  });
  const open = (id) => {
    output.open(id);
    windows.at(-1).emit('ready-to-show');
    return windows.at(-1);
  };
  return { output, open, windows, statuses, state };
}

test('opens pinned on the external display by default', (t) => {
  const { output, open, statuses } = setup(t);
  const win = open();
  assert.equal(win.page, 'page.html');
  assert.equal(win.options.type, 'panel');
  assert.equal(win.onTop, true);
  assert.deepEqual(win.bounds, EXTERNAL.bounds);
  assert.equal(statuses.at(-1).displayName, 'Display 2');
  assert.equal(output.getStatus().onScreen, true);
});

test('is an ordinary fullscreen window on the only display', (t) => {
  const { output, open } = setup(t, { displays: [PRIMARY] });
  const win = open();
  assert.equal(win.fullScreen, true);
  assert.equal(win.onTop, false);
  assert.equal(output.getStatus().isExternal, false);
});

test('replaces the window when moving between pinned and unpinned displays', (t) => {
  const { open, windows } = setup(t);
  const first = open(2);
  open(1);
  assert.equal(windows.length, 2);
  assert.equal(first.destroyed, true);
});

test('falls back to the primary display when the external one is unplugged', (t) => {
  const { output, open, state, windows } = setup(t);
  open(2);
  state.displays = [PRIMARY];
  output.displaysChanged();
  windows.at(-1).emit('ready-to-show');
  assert.equal(output.getStatus().displayId, PRIMARY.id);
});

test('leaving fullscreen shrinks a pinned window, until something goes live', (t) => {
  const { output, open, state } = setup(t);
  const win = open();
  output.toggleFullscreen();
  assert.equal(win.bounds.width, 960);
  assert.equal(output.getStatus().isFullScreen, false);
  state.live = true;
  t.mock.timers.tick(2000);
  assert.deepEqual(win.bounds, EXTERNAL.bounds);
  assert.equal(output.getStatus().isFullScreen, true);
});

test('close reports the window as gone, and reload then does nothing', (t) => {
  const { output, open, statuses } = setup(t);
  const win = open();
  output.close();
  output.reload();
  assert.equal(output.exists(), false);
  assert.equal(win.reloads, 0);
  assert.equal(statuses.at(-1).active, false);
});

test('only its own page can report that it is covered', (t) => {
  const { output, open } = setup(t);
  const win = open();
  output.setPageVisible({}, false);
  assert.equal(output.getStatus().onScreen, true);
  output.setPageVisible(win.webContents, false);
  assert.equal(output.getStatus().onScreen, false);
});
