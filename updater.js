const { getUpdateMode, isTimerIdle, releaseUrl } = require('./update-policy');

const FIRST_CHECK_DELAY_MS = 10 * 1000;
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

/**
 * Keeps the update state for the desktop controller. The app is used live, so
 * nothing here restarts it: downloads start only while the timer is idle and
 * installing needs a click (or a normal quit while idle).
 */
function createUpdater({ autoUpdater, mode, currentVersion, getTimerState, openExternal, onState, logger = console }) {
  let status = mode === 'off' ? 'off' : 'idle';
  let version = null;
  let percent = 0;
  let wasIdle = true;

  const idle = () => isTimerIdle(getTimerState());

  function getState() {
    return { mode, currentVersion, status, version, percent, canInstall: idle() };
  }

  function publish(next = status) {
    status = next;
    onState(getState());
  }

  function download() {
    if (mode !== 'auto' || status !== 'available' || !idle()) return;
    percent = 0;
    publish('downloading');
    // Failures also arrive on the 'error' event, which handles them.
    autoUpdater.downloadUpdate().catch(() => {});
  }

  async function check() {
    if (mode === 'off' || status === 'downloading' || status === 'downloaded') return getState();
    // Keep an already-found update on screen while looking again.
    if (status !== 'available') publish('checking');
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      logger.warn('[updates] check failed:', err.message);
    }
    return getState();
  }

  function install() {
    if (mode === 'notify' && status === 'available') {
      openExternal(releaseUrl(version));
      return true;
    }
    if (mode === 'auto' && status === 'downloaded' && idle()) {
      autoUpdater.quitAndInstall(true, true);
      return true;
    }
    return false;
  }

  // Called on every timer broadcast; only an idle/busy change does anything.
  function timerChanged() {
    const nowIdle = idle();
    if (nowIdle === wasIdle) return;
    wasIdle = nowIdle;
    publish();
    download();
  }

  // Quitting mid-item is usually a quick restart, so don't run the installer then.
  function beforeQuit() {
    if (mode === 'auto') autoUpdater.autoInstallOnAppQuit = idle();
  }

  function start() {
    if (mode === 'off') return;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = mode === 'auto';

    autoUpdater.on('update-available', (info) => {
      version = info.version;
      publish('available');
      download();
    });
    autoUpdater.on('update-not-available', () => {
      version = null;
      publish('up-to-date');
    });
    autoUpdater.on('download-progress', (progress) => {
      percent = Math.round(progress.percent);
      publish('downloading');
    });
    autoUpdater.on('update-downloaded', (info) => {
      version = info.version;
      publish('downloaded');
    });
    autoUpdater.on('error', (err) => {
      // Venues are often offline: log it and carry on.
      logger.warn('[updates]', err.message);
      if (status === 'downloading') publish('available');
      else if (status === 'checking') publish('error');
    });

    setTimeout(check, FIRST_CHECK_DELAY_MS).unref?.();
    setInterval(check, CHECK_INTERVAL_MS).unref?.();
  }

  return { start, check, install, getState, timerChanged, beforeQuit };
}

function setupUpdates({ app, ipcMain, shell, getMainWindow, getTimerState }) {
  const devFeedUrl = app.isPackaged ? '' : process.env.DTE_UPDATE_FEED_URL || '';
  const mode = getUpdateMode({
    platform: process.platform,
    isPackaged: app.isPackaged,
    isPortable: Boolean(process.env.PORTABLE_EXECUTABLE_DIR),
    devFeedUrl,
  });

  let autoUpdater = null;
  if (mode !== 'off') {
    ({ autoUpdater } = require('electron-updater'));
    if (devFeedUrl) {
      autoUpdater.forceDevUpdateConfig = true;
      autoUpdater.setFeedURL({ provider: 'generic', url: devFeedUrl });
    }
  }

  const updater = createUpdater({
    autoUpdater,
    mode,
    currentVersion: app.getVersion(),
    getTimerState,
    openExternal: (url) => shell.openExternal(url),
    onState: (state) => getMainWindow()?.webContents.send('updates:state', state),
  });

  // The projector window shares the preload; only the controller may act.
  const fromController = (event) => event.sender === getMainWindow()?.webContents;
  ipcMain.handle('updates:getState', () => updater.getState());
  ipcMain.handle('updates:check', (event) => (fromController(event) ? updater.check() : null));
  ipcMain.handle('updates:install', (event) => fromController(event) && updater.install());
  app.on('before-quit', () => updater.beforeQuit());

  updater.start();
  return updater;
}

module.exports = { createUpdater, setupUpdates };
