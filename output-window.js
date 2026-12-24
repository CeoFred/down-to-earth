/**
 * A window that shows one page on a chosen display and keeps it there. On an
 * external display it is pinned on top; on the primary one it is an ordinary
 * fullscreen window, so it never covers the controller for good.
 */
const KEEPALIVE_MS = 2000;

function getDisplayLabel(display, index, primaryDisplayId) {
  const label = display.label?.trim();
  if (label) return label;
  if (display.id === primaryDisplayId) return 'Primary Display';
  return `Display ${index + 1}`;
}

/**
 * `isLive` says whether something is running that must stay on screen.
 * `onStatus` receives the window's status whenever it changes. `isTaken` says a
 * display belongs to another output. With `requireDisplay` the window closes
 * when its display goes, instead of moving to another one.
 */
function createOutputWindow({
  BrowserWindow,
  screen,
  page,
  preload,
  icon,
  isLive = () => false,
  isTaken = () => false,
  requireDisplay = false,
  onStatus = () => {},
  platform = process.platform,
}) {
  let window = null;
  let keepAlive = null;
  let pinned = false; // pinned = always-on-top window covering an external display
  let expanded = true; // pinned windows only: false once the user leaves fullscreen
  let pageVisible = true; // reported by the page (false when covered)
  let preferredDisplayId = null;
  let lastStatusKey = '';

  const exists = () => Boolean(window && !window.isDestroyed());

  function resolveDisplay(displayId) {
    const displays = screen.getAllDisplays();
    const primaryId = screen.getPrimaryDisplay().id;
    const wanted = displays.find((d) => String(d.id) === String(displayId));
    if (requireDisplay) return wanted;
    const free = displays.filter((d) => !isTaken(d.id));
    return free.find((d) => String(d.id) === String(displayId))
      || free.find((d) => d.id !== primaryId) || free[0] || displays[0];
  }

  // Only external displays are pinned, so the output never covers the controller.
  const shouldPinOnDisplay = (display) => display.id !== screen.getPrimaryDisplay().id;

  const currentDisplay = () => screen.getDisplayMatching(window.getBounds());

  function pin(display) {
    expanded = true;
    window.setBounds(display.bounds);
    window.setAlwaysOnTop(true, 'screen-saver');
    if (platform === 'darwin') {
      window.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true,
      });
    }
    window.showInactive();
    window.moveTop();
  }

  function getStatus() {
    const primaryId = screen.getPrimaryDisplay().id;
    const displays = screen.getAllDisplays().map((display, index) => ({
      id: display.id,
      label: getDisplayLabel(display, index, primaryId),
      isPrimary: display.id === primaryId,
      bounds: display.bounds,
    }));
    const closed = (label) => ({
      active: false,
      label,
      displayName: label,
      isExternal: false,
      isFullScreen: false,
      onScreen: false,
      displays,
      allDisplays: displays,
    });

    if (!exists()) return closed('Disconnected');

    try {
      const display = currentDisplay();
      const info = displays.find((candidate) => candidate.id === display.id);

      return {
        active: true,
        isExternal: display.id !== primaryId,
        isFullScreen: pinned ? expanded : window.isFullScreen(),
        onScreen: window.isVisible()
          && !window.isMinimized()
          && pageVisible
          && (!pinned || expanded),
        displayName: info?.label || display.label || `Display ${display.id}`,
        displayId: display.id,
        displays,
        allDisplays: displays,
      };
    } catch (err) {
      console.error(`Error calculating the status of ${page}:`, err);
      return closed('Error');
    }
  }

  function publishStatus() {
    const status = getStatus();
    lastStatusKey = JSON.stringify(status);
    onStatus(status);
  }

  function publishStatusIfChanged() {
    if (JSON.stringify(getStatus()) !== lastStatusKey) publishStatus();
  }

  function enforcePresence() {
    if (!exists()) return;

    const live = isLive();

    try {
      if (pinned) {
        const display = currentDisplay();
        if (live && !expanded) {
          pin(display);
        } else if (expanded) {
          if (window.isMinimized()) window.restore();
          if (!window.isVisible()) window.showInactive();
          const bounds = window.getBounds();
          if (['x', 'y', 'width', 'height'].some((key) => bounds[key] !== display.bounds[key])) {
            window.setBounds(display.bounds);
          }
          window.moveTop();
        }
      } else if (live) {
        if (!window.isVisible()) window.show();
        if (!window.isFullScreen()) window.setFullScreen(true);
      }
    } catch (err) {
      console.error(`Unable to keep ${page} on screen:`, err);
    }

    publishStatusIfChanged();
  }

  function updateKeepAlive() {
    if (exists()) {
      if (!keepAlive) {
        keepAlive = setInterval(enforcePresence, KEEPALIVE_MS);
        keepAlive.unref?.();
      }
      enforcePresence();
      return;
    }

    if (keepAlive) {
      clearInterval(keepAlive);
      keepAlive = null;
    }
  }

  // takeFocus is false for automatic re-placement, so it never steals focus.
  function open(displayId = null, { takeFocus = true } = {}) {
    if (displayId) preferredDisplayId = displayId;

    const display = resolveDisplay(preferredDisplayId);
    if (!display) return close();
    const shouldPin = shouldPinOnDisplay(display);

    // The window type cannot change after creation, so switching between
    // pinned and unpinned means replacing the window.
    if (exists() && pinned !== shouldPin) {
      const oldWindow = window;
      window = null;
      oldWindow.destroy();
    }

    if (exists()) {
      if (shouldPin) {
        pin(display);
      } else if (takeFocus) {
        window.show();
        window.focus();
      }
      updateKeepAlive();
      publishStatus();
      return;
    }

    const { bounds } = display;
    const pinnedOptions = {
      // A macOS panel can float over other apps' fullscreen Spaces.
      ...(platform === 'darwin' ? { type: 'panel' } : {}),
      show: false,
      enableLargerThanScreen: true, // lets macOS cover the menu bar
      hasShadow: false,
      roundedCorners: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
    };

    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      autoHideMenuBar: true,
      backgroundColor: '#000000',
      icon,
      ...(shouldPin ? pinnedOptions : { fullscreen: true }),
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    window = win;
    pinned = shouldPin;
    expanded = true;
    pageVisible = true;

    win.loadFile(page);

    win.once('ready-to-show', () => {
      if (window !== win) return;
      if (shouldPin) pin(display);
      else win.setFullScreen(true);
      updateKeepAlive();
      publishStatus();
    });

    win.on('closed', () => {
      if (window && window !== win) return; // replaced
      window = null;
      updateKeepAlive();
      publishStatus();
    });

    // Track if the window is moved between displays manually (if not in fullscreen)
    win.on('moved', publishStatus);
    win.on('resized', publishStatus);
  }

  function close() {
    if (!exists()) return;
    const win = window;
    window = null;
    win.close();
    updateKeepAlive();
    publishStatus();
  }

  function reload() {
    if (exists()) window.reload();
  }

  function toggleFullscreen() {
    if (!exists()) return;

    if (!pinned) {
      window.setFullScreen(!window.isFullScreen());
    } else if (expanded) {
      const { x, y, width, height } = currentDisplay().bounds;
      expanded = false;
      window.setAlwaysOnTop(false);
      window.setBounds({
        x: x + Math.round(width / 4),
        y: y + Math.round(height / 4),
        width: Math.round(width / 2),
        height: Math.round(height / 2),
      });
    } else {
      pin(currentDisplay());
    }
    updateKeepAlive();
    publishStatus();
  }

  function bringToFront() {
    if (!exists()) return;

    if (window.isMinimized()) window.restore();
    if (pinned) {
      pin(currentDisplay());
    } else {
      window.show();
      window.focus();
    }
    publishStatusIfChanged();
  }

  // A monitor was plugged in, unplugged or rearranged.
  function displaysChanged() {
    if (exists()) open(null, { takeFocus: false });
    publishStatus();
  }

  // Ignored unless it comes from this window's own page.
  function setPageVisible(sender, visible) {
    if (!exists() || sender !== window.webContents) return;
    pageVisible = Boolean(visible);
    publishStatusIfChanged();
  }

  return {
    open,
    close,
    reload,
    toggleFullscreen,
    bringToFront,
    displaysChanged,
    setPageVisible,
    keepOnScreen: updateKeepAlive,
    getStatus,
    exists,
  };
}

module.exports = { createOutputWindow };
