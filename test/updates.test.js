const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { getUpdateMode, isTimerIdle, releaseUrl } = require('../update-policy');
const { createUpdater } = require('../updater');

const IDLE = { isRunning: false, isPaused: false, isOvertime: false };
const RUNNING = { ...IDLE, isRunning: true };

function setup(mode, initialTimer = IDLE) {
  const autoUpdater = new EventEmitter();
  const calls = { download: 0, install: 0, opened: [] };
  autoUpdater.checkForUpdates = async () => autoUpdater.emit('update-available', { version: '1.3.0' });
  autoUpdater.downloadUpdate = async () => { calls.download += 1; };
  autoUpdater.quitAndInstall = () => { calls.install += 1; };

  let timer = initialTimer;
  const updater = createUpdater({
    autoUpdater,
    mode,
    currentVersion: '1.2.0',
    getTimerState: () => timer,
    openExternal: (url) => calls.opened.push(url),
    onState: () => {},
    logger: { warn: () => {} },
  });
  updater.start();
  const setTimer = (next) => { timer = next; updater.timerChanged(); };
  return { updater, autoUpdater, calls, setTimer };
}

test('update mode per platform', () => {
  const packaged = { isPackaged: true };
  assert.equal(getUpdateMode({ ...packaged, platform: 'win32' }), 'auto');
  assert.equal(getUpdateMode({ ...packaged, platform: 'win32', isPortable: true }), 'notify');
  assert.equal(getUpdateMode({ ...packaged, platform: 'darwin' }), 'notify');
  assert.equal(getUpdateMode({ ...packaged, platform: 'linux' }), 'off');
  assert.equal(getUpdateMode({ isPackaged: false, platform: 'darwin' }), 'off');
  assert.equal(getUpdateMode({ isPackaged: false, platform: 'darwin', devFeedUrl: 'http://localhost:1' }), 'notify');
});

test('paused and overtime are not idle', () => {
  assert.equal(isTimerIdle(IDLE), true);
  assert.equal(isTimerIdle(RUNNING), false);
  assert.equal(isTimerIdle({ ...IDLE, isPaused: true }), false);
  assert.equal(isTimerIdle({ ...IDLE, isOvertime: true }), false);
});

test('release link rejects anything that is not a version', () => {
  assert.match(releaseUrl('1.3.0'), /\/releases\/tag\/1\.3\.0$/);
  assert.match(releaseUrl('../../evil'), /\/releases\/latest$/);
});

test('download waits for the timer to be idle', async () => {
  const { updater, calls, setTimer } = setup('auto', RUNNING);
  setTimer(RUNNING);
  await updater.check();
  assert.equal(calls.download, 0);
  setTimer(IDLE);
  assert.equal(calls.download, 1);
});

test('install is refused while a timer is live', async () => {
  const { updater, autoUpdater, calls, setTimer } = setup('auto');
  await updater.check();
  autoUpdater.emit('update-downloaded', { version: '1.3.0' });

  setTimer({ ...IDLE, isPaused: true });
  assert.equal(updater.getState().canInstall, false);
  assert.equal(updater.install(), false);
  updater.beforeQuit();
  assert.equal(autoUpdater.autoInstallOnAppQuit, false);
  assert.equal(calls.install, 0);

  setTimer(IDLE);
  updater.beforeQuit();
  assert.equal(autoUpdater.autoInstallOnAppQuit, true);
  assert.equal(updater.install(), true);
  assert.equal(calls.install, 1);
});

test('notify mode only opens the release page', async () => {
  const { updater, calls } = setup('notify');
  await updater.check();
  assert.equal(updater.install(), true);
  assert.equal(calls.download, 0);
  assert.equal(calls.install, 0);
  assert.match(calls.opened[0], /tag\/1\.3\.0$/);
});

test('a failed re-check keeps the known update', async () => {
  const { updater, autoUpdater } = setup('notify');
  await updater.check();
  autoUpdater.checkForUpdates = async () => {
    autoUpdater.emit('error', new Error('offline'));
    throw new Error('offline');
  };
  await updater.check();
  assert.equal(updater.getState().status, 'available');
});

test('off mode never checks', async () => {
  const { updater } = setup('off');
  await updater.check();
  assert.equal(updater.getState().status, 'off');
});
