/**
 * The countdown itself: no Electron, sockets or files, so it can be tested with
 * a fake clock.
 */
const TICK_MS = 250;
const ADVANCE_AFTER_MS = 10000;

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

// The running item is tracked by position, so follow it when an item is removed.
function getIndexAfterPlaylistChange(before, after, index) {
  if (index < 0) return index;

  if (after.length === before.length - 1) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let removed = 0;
    while (removed < after.length && same(before[removed], after[removed])) removed += 1;

    if (index > removed) return index - 1;
    if (index === removed) {
      // With identical neighbours, assume the one that was not running was removed.
      return index > 0 && same(before[index - 1], before[index]) ? index - 1 : -1;
    }
  }

  return index < after.length ? index : -1;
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
  };
  let interval = null;
  let endsAt = null;
  let startsAt = null;
  let overtimeStartedAt = null;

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

    if (!next) return reset();

    onAdvance(next);
    start(itemDurationMs(next), itemWrapUp(next, settings.wrapUp), nextIndex);
  }

  function tick() {
    if (syncFromClock()) onFinished();

    // Only a playlist item has a "next". A manual timer keeps counting overtime.
    if (
      state.isOvertime &&
      getSettings().autoAdvance &&
      state.currentPlaylistIndex >= 0 &&
      state.overtimeMs >= ADVANCE_AFTER_MS
    ) {
      return advance();
    }

    onUpdate();
  }

  function runInterval() {
    stopTicking();
    // Send state right away so clients don't wait for the first tick.
    onUpdate();
    interval = setIntervalFn(tick, TICK_MS);
  }

  // A playlist item's own delay wins over the default. 0 means start at once.
  function startDelayMs(index) {
    const settings = getSettings();
    const seconds = settings.playlists?.[index]?.delaySec ?? settings.startDelaySec;
    return Math.max(0, Number(seconds) || 0) * 1000;
  }

  function start(ms, wrapUp = null, index = -1) {
    state.currentPlaylistIndex = index;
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

  function reset() {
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
    });
    endsAt = null;
    overtimeStartedAt = null;
    stopTicking();
    onRunningChange();
    onUpdate();
  }

  // Zero or less means that far into overtime.
  function seek(ms) {
    const target = Number(ms) || 0;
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

  // Returns true when the running item's position moved. The caller sends the update.
  function playlistChanged(before, after) {
    const previous = state.currentPlaylistIndex;
    state.currentPlaylistIndex = getIndexAfterPlaylistChange(before, after, previous);
    return state.currentPlaylistIndex !== previous;
  }

  return {
    start,
    pause,
    resume,
    reset,
    seek,
    playlistChanged,
    getState: () => ({ ...state }),
  };
}

module.exports = { createTimerEngine, getIndexAfterPlaylistChange, ADVANCE_AFTER_MS, TICK_MS };
