/**
 * The countdown itself: no Electron, sockets or files, so it can be tested with
 * a fake clock.
 */
const TICK_MS = 250;
// Time between a playlist item ending and the next one starting.
const DEFAULT_TRANSITION_SEC = 10;

function itemDurationMs(item) {
  return ((item.hours || 0) * 3600 + (item.minutes || 0) * 60 + (item.seconds || 0)) * 1000;
}

function itemWrapUp(item, defaults) {
  if (!item.yellowSec && !item.redSec) return null;
  return {
    yellowMs: (item.yellowSec || 60) * 1000,
    redMs: (item.redSec || 30) * 1000,
    flashOnRed: defaults?.flashOnRed ?? true,
    flashOnOvertime: defaults?.flashOnOvertime ?? true,
    soundOnYellow: defaults?.soundOnYellow ?? false,
    soundOnRed: defaults?.soundOnRed ?? true,
  };
}

function createTimerEngine({
  getSettings,
  onUpdate = () => {},
  onFinished = () => {},
  onStart = () => {},
  onAdvance = () => {},
  onRunningChange = () => {},
  now = Date.now,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
}) {
  const state = {
    remainingMs: 0,
    totalMs: 0, // The duration the timer started with
    isRunning: false,
    isPaused: false,
    isOvertime: false,
    overtimeMs: 0,
    activeWrapUp: null, // Current timer's wrap-up overrides
    isStarting: false, // Waiting out the start delay
    startsInMs: 0,
    currentPlaylistIndex: -1,
    showEnded: false, // The last playlist item has just finished
  };
  let interval = null;
  let endsAt = null;
  // The running item is followed by id, so reordering cannot switch items.
  let itemId = null;
  let startsAt = null;
  let overtimeStartedAt = null;
  // The operator can hold the transition; held time does not count towards it.
  let holdFrom = null;
  let heldMs = 0;

  function clearHold() {
    holdFrom = null;
    heldMs = 0;
  }

  // The transition screen between items; null when there is none to show.
  function getTransition() {
    const settings = getSettings();
    const index = state.currentPlaylistIndex;
    if (!state.isOvertime || !settings.autoAdvance || index < 0) return null;
    if (settings.show?.showTransition === false || !settings.playlists?.[index + 1]) return null;
    const seconds = Number(settings.show?.transitionSec) || DEFAULT_TRANSITION_SEC;
    const totalMs = Math.min(300, Math.max(3, seconds)) * 1000;
    const elapsed = (holdFrom ?? state.overtimeMs) - heldMs;
    return { totalMs, remainingMs: Math.max(0, totalMs - elapsed), held: holdFrom !== null };
  }

  function stopTicking() {
    clearIntervalFn(interval);
    interval = null;
  }

  // Returns true on the tick where the countdown reaches zero.
  function syncFromClock() {
    if (!state.isRunning) return false;
    const time = now();

    if (state.isStarting) {
      state.startsInMs = Math.max(0, startsAt - time);
      if (state.startsInMs > 0) return false;
      state.isStarting = false;
      // Count from when the delay ended, not from this tick.
      endsAt = startsAt + state.remainingMs;
    }

    if (state.isOvertime) {
      state.overtimeMs = Math.max(0, time - (overtimeStartedAt || time));
      return false;
    }

    state.remainingMs = Math.max(0, (endsAt || time) - time);
    if (state.remainingMs > 0) return false;

    state.isOvertime = true;
    overtimeStartedAt = endsAt || time;
    state.overtimeMs = Math.max(0, time - overtimeStartedAt);
    return true;
  }

  function anchorToClock() {
    const time = now();
    if (state.isStarting) {
      startsAt = time + state.startsInMs;
    } else if (state.isOvertime) {
      endsAt = time;
      overtimeStartedAt = time - state.overtimeMs;
    } else {
      endsAt = time + state.remainingMs;
      overtimeStartedAt = null;
    }
  }

  function advance() {
    const nextIndex = state.currentPlaylistIndex + 1;
    const settings = getSettings();
    const next = settings.playlists?.[nextIndex];

    // Nothing left: go idle, and let the screens say the show is over.
    if (!next) return reset(true);

    onAdvance(next);
    start(itemDurationMs(next), itemWrapUp(next, settings.wrapUp), nextIndex);
  }

  function tick() {
    if (syncFromClock()) onFinished();

    // Only a playlist item has a "next". A manual timer keeps counting overtime.
    if (state.isOvertime && getSettings().autoAdvance && state.currentPlaylistIndex >= 0) {
      const transition = getTransition();
      if (!transition || (!transition.held && transition.remainingMs <= 0)) return advance();
    }

    onUpdate();
  }

  function runInterval() {
    stopTicking();
    // Send state right away so clients don't wait for the first tick.
    onUpdate();
    interval = setIntervalFn(tick, TICK_MS);
  }

  // Playlist items have no delay unless set on the item. The default is for
  // timers started by hand. 0 means start at once.
  function startDelayMs(index) {
    const settings = getSettings();
    const item = settings.playlists?.[index];
    const seconds = item ? item.delaySec : settings.startDelaySec;
    return Math.max(0, Number(seconds) || 0) * 1000;
  }

  function start(ms, wrapUp = null, index = -1) {
    clearHold();
    state.showEnded = false;
    state.currentPlaylistIndex = index;
    itemId = getSettings().playlists?.[index]?.id ?? null;
    if (typeof ms === 'number') {
      state.remainingMs = Math.max(0, ms);
      state.totalMs = Math.max(0, ms);
      state.overtimeMs = 0;
      state.isOvertime = false;
      state.activeWrapUp = wrapUp;
    }
    state.startsInMs = state.remainingMs > 0 ? startDelayMs(index) : 0;
    state.isStarting = state.startsInMs > 0;
    if (state.remainingMs <= 0) {
      state.remainingMs = 0;
      state.isOvertime = true;
    }
    state.isRunning = true;
    state.isPaused = false;
    anchorToClock();
    runInterval();
    onRunningChange();
    onStart(index);
  }

  function pause() {
    syncFromClock();
    state.isRunning = false;
    state.isPaused = true;
    endsAt = null;
    startsAt = null;
    overtimeStartedAt = null;
    stopTicking();
    onRunningChange();
    onUpdate();
  }

  function resume() {
    if (state.isRunning) return;
    state.isRunning = true;
    state.isPaused = false;
    anchorToClock();
    runInterval();
    onRunningChange();
  }

  function reset(showEnded = false) {
    clearHold();
    Object.assign(state, {
      remainingMs: 0,
      totalMs: 0,
      isRunning: false,
      isPaused: false,
      isOvertime: false,
      overtimeMs: 0,
      activeWrapUp: null,
      isStarting: false,
      startsInMs: 0,
      currentPlaylistIndex: -1,
      showEnded: showEnded === true,
    });
    endsAt = null;
    overtimeStartedAt = null;
    itemId = null;
    stopTicking();
    onRunningChange();
    onUpdate();
  }

  // Zero or less means that far into overtime.
  function seek(ms) {
    const target = Number(ms) || 0;
    clearHold();
    // Moving the position skips whatever is left of the start delay.
    state.isStarting = false;
    state.startsInMs = 0;
    state.isOvertime = target <= 0;
    state.remainingMs = state.isOvertime ? 0 : target;
    state.overtimeMs = state.isOvertime ? Math.abs(target) : 0;
    if (state.isRunning) anchorToClock();
    onRunningChange();
    onUpdate();
  }

  // Returns true when the running item's position moved. The caller sends the
  // update. A removed item keeps running at -1, and returns if the removal is undone.
  function playlistChanged(playlists) {
    if (itemId === null) return false;
    const previous = state.currentPlaylistIndex;
    state.currentPlaylistIndex = playlists.findIndex((item) => item.id === itemId);
    return state.currentPlaylistIndex !== previous;
  }

  function skipTransition() {
    const transition = getTransition();
    if (transition) advance();
  }

  function toggleHold() {
    syncFromClock();
    if (holdFrom !== null) {
      heldMs += state.overtimeMs - holdFrom;
      holdFrom = null;
    } else if (getTransition()) {
      holdFrom = state.overtimeMs;
    }
    onUpdate();
  }

  return {
    start,
    skipTransition,
    toggleHold,
    pause,
    resume,
    reset,
    seek,
    playlistChanged,
    getState: () => ({ ...state, transition: getTransition() }),
  };
}

module.exports = { createTimerEngine, DEFAULT_TRANSITION_SEC, TICK_MS };
