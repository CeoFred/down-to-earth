/**
 * Runs the event countdown's output: what is saved, what the page shows, and
 * its window and NDI source. The window and NDI sender are passed in.
 */
const { createEventCountdown, findChangeError } = require('./event-countdown');

/**
 * `getSaved` returns the saved `{ items, liveId, displayId, ndiEnabled }` and
 * `save` stores a part of it. `getMainDisplayId` is the display the main
 * projector is on, or null.
 */
function createEventOutput({
  getSaved,
  save,
  window,
  ndi,
  getMainDisplayId = () => null,
  getHostUrl = () => '',
  onView = () => {},
  now = Date.now,
  ...timers
}) {
  const countdown = createEventCountdown({ getSettings: getSaved, onUpdate: () => publish(), now, ...timers });
  let lastPhase = 'idle';

  function getView() {
    const state = countdown.getState();
    const item = (getSaved().items || []).find((candidate) => candidate.id === state.id);
    return {
      ...state,
      label: item?.label || '',
      labelPosition: item?.labelPosition === 'below' ? 'below' : 'above',
      look: item?.look || {},
      atZero: item?.atZero || { type: 'none' },
      hostUrl: getHostUrl(),
    };
  }

  function publish() {
    const view = getView();
    onView(view);
    // Going on air brings a shrunken window back.
    if (view.phase !== lastPhase) {
      lastPhase = view.phase;
      window.keepOnScreen();
    }
  }

  // Why the countdown cannot use a display, or null if it can.
  function displayError(displayId) {
    const display = window.getStatus().displays.find((candidate) => String(candidate.id) === String(displayId));
    if (!display) return 'That display is not connected.';
    if (String(getMainDisplayId()) === String(display.id)) return 'The main projector is on that display.';
    return null;
  }

  function update({ items, liveId } = {}) {
    const previous = getSaved();
    const next = { items: items ?? previous.items ?? [], liveId: liveId === undefined ? previous.liveId : liveId };
    if (!Array.isArray(next.items) || next.items.some((item) => typeof item?.id !== 'string')) {
      return { ok: false, error: 'Those countdowns could not be read.' };
    }
    // Deleting the live countdown takes it off air.
    if (!next.items.some((item) => item.id === next.liveId)) next.liveId = liveId ? next.liveId : null;

    const error = findChangeError(previous, next, now());
    if (error) return { ok: false, error };

    const result = save(next);
    countdown.refresh();
    // The words or the look may have changed without the time changing.
    publish();
    return result;
  }

  // action: open, close, fullscreen or ndi.
  function control({ action, displayId, enabled } = {}) {
    if (action === 'open') {
      const wanted = displayId ?? getSaved().displayId;
      const error = displayError(wanted);
      if (error) return { ok: false, error };
      window.open(wanted);
      window.keepOnScreen();
      return save({ displayId: Number(wanted) });
    }
    if (action === 'close') {
      window.close();
      return save({ displayId: null });
    }
    if (action === 'fullscreen') {
      window.toggleFullscreen();
      return { ok: true };
    }
    if (action === 'ndi') {
      const result = save({ ndiEnabled: Boolean(enabled) });
      ndi.setEnabled(Boolean(enabled));
      return result;
    }
    return { ok: false, error: 'Unknown command.' };
  }

  // The window only reopens where the operator last put it.
  function start() {
    const { displayId, ndiEnabled } = getSaved();
    countdown.refresh();
    ndi.setEnabled(Boolean(ndiEnabled));
    if (displayId && !displayError(displayId)) window.open(displayId);
  }

  // Closes the outputs when the app closes, keeping what was saved.
  function stop() {
    countdown.dispose();
    window.close();
    ndi.setEnabled(false);
  }

  const occupies = (displayId) => window.exists() && String(window.getStatus().displayId) === String(displayId);
  const isOnAir = () => countdown.getState().phase !== 'idle';

  return { start, stop, update, control, getView, occupies, isOnAir };
}

module.exports = { createEventOutput };
