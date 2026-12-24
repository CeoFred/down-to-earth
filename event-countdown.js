/**
 * The countdown to a date and time: no Electron, sockets or files, so it can be
 * tested with a fake clock. The saved settings say which countdown is live; this
 * works out how long is left.
 */
const TICK_MS = 250;
const TARGET_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * A target is a wall-clock time on this computer, "YYYY-MM-DDTHH:mm:ss". The
 * seconds may be left out. Returns it in epoch milliseconds, or null when there
 * is no such moment.
 */
function parseTarget(target) {
  const match = TARGET_PATTERN.exec(String(target));
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => Number(part || 0));
  const date = new Date(year, month - 1, day, hour, minute, second);
  // Date rolls 30 February over into March, so check nothing moved.
  const same = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    && date.getHours() === hour && date.getMinutes() === minute && date.getSeconds() === second;
  return same ? date.getTime() : null;
}

/**
 * Why a change to the saved countdowns must be refused, or null if it is fine.
 * Only new or changed times are checked, so a countdown that has already
 * finished can still be edited.
 */
function findChangeError(previous, next, nowMs = Date.now()) {
  const before = new Map((previous?.items || []).map((item) => [item.id, item]));
  const items = next?.items || [];

  for (const item of items) {
    if (before.get(item.id)?.target === item.target) continue;
    const at = parseTarget(item.target);
    if (at === null) return 'Choose a date and time.';
    if (at <= nowMs) return 'Choose a time in the future.';
  }

  if (next?.liveId && next.liveId !== previous?.liveId) {
    const at = parseTarget(items.find((item) => item.id === next.liveId)?.target);
    if (at === null) return 'That countdown no longer exists.';
    if (at <= nowMs) return 'That time has passed. Choose a new one first.';
  }

  return null;
}

/**
 * `getSettings` returns the saved `{ items, liveId }`. Call `refresh` at start-up
 * and after every change to them. `onUpdate` receives the state whenever the
 * second on screen, the phase or the live countdown changes.
 */
function createEventCountdown({
  getSettings,
  onUpdate = () => {},
  now = Date.now,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
}) {
  let interval = null;
  let lastKey = '';

  // Always worked out from the clock, so sleep or a late start causes no drift.
  function getState() {
    const { items = [], liveId = null } = getSettings() || {};
    const item = liveId ? items.find((candidate) => candidate.id === liveId) : null;
    const targetAt = item ? parseTarget(item.target) : null;
    if (targetAt === null) return { phase: 'idle', id: null, targetAt: null, remainingMs: 0 };

    const remainingMs = Math.max(0, targetAt - now());
    return { phase: remainingMs > 0 ? 'counting' : 'finished', id: item.id, targetAt, remainingMs };
  }

  function publish() {
    const state = getState();
    const key = [state.phase, state.id, state.targetAt, Math.ceil(state.remainingMs / 1000)].join('|');
    if (key === lastKey) return state;
    lastKey = key;
    onUpdate(state);
    return state;
  }

  function dispose() {
    clearIntervalFn(interval);
    interval = null;
  }

  function refresh() {
    // Keeps ticking after zero, in case the computer's clock is set back.
    if (publish().phase === 'idle') dispose();
    else if (!interval) interval = setIntervalFn(publish, TICK_MS);
  }

  return { refresh, getState, dispose };
}

module.exports = { createEventCountdown, findChangeError, parseTarget, TICK_MS };
