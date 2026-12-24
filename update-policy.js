// Pure rules for app updates. No Electron imports, so `npm test` can cover them.

const RELEASES_URL = 'https://github.com/CeoFred/down-to-earth/releases';

/**
 * auto   - download and install inside the app (Windows installer build)
 * notify - show that a version exists and link to it (macOS until signed, Windows portable)
 * off    - never check (unpackaged runs, other platforms)
 */
function getUpdateMode({ platform, isPackaged, isPortable = false, devFeedUrl = '' }) {
  if (!isPackaged) return devFeedUrl ? 'notify' : 'off';
  if (platform === 'win32') return isPortable ? 'notify' : 'auto';
  if (platform === 'darwin') return 'notify';
  return 'off';
}

// A paused or overtime timer is still a live item, so neither counts as idle.
function isTimerIdle({ isRunning, isPaused, isOvertime }) {
  return !isRunning && !isPaused && !isOvertime;
}

function releaseUrl(version) {
  // The version comes from a downloaded file, so only a plain semver goes into the URL.
  return /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version || '')
    ? `${RELEASES_URL}/tag/${version}`
    : `${RELEASES_URL}/latest`;
}

module.exports = { getUpdateMode, isTimerIdle, releaseUrl };
