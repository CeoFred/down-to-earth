// The screen between playlist items, the rundown strip and Get Attention.

function createStage({ playBeep, fitText }) {
  const stage = document.getElementById('stage');
  const byId = (id) => document.getElementById(id);
  const RING_LENGTH = 2 * Math.PI * 45;
  let act = null;
  let preview = null;
  let closing = false;
  let lastSecond = null;
  let fittedFor = '';

  // Short transitions give the middle act whatever the other two leave over.
  function actFor({ remainingMs, totalMs, ended }) {
    const elapsed = totalMs - remainingMs;
    if (ended) return elapsed < 3000 ? 'timeup' : 'end';
    if (remainingMs <= Math.min(3000, totalMs * 0.4)) return 'handover';
    return elapsed < Math.min(3000, totalMs * 0.3) ? 'timeup' : 'next';
  }

  // Letters land one by one, but a line only ever breaks between words.
  function spellOut(element, text) {
    let index = 0;
    const words = String(text).split(' ').map((word) => {
      const group = document.createElement('span');
      group.append(
        ...[...word].map((letter) => {
          const span = document.createElement('span');
          span.textContent = letter;
          span.style.animationDelay = `${0.15 + index++ * 0.05}s`;
          return span;
        }),
      );
      return group;
    });
    element.replaceChildren(...words.flatMap((word, at) => (at ? [' ', word] : [word])));
  }

  function hide() {
    if (act === null) return;
    // After the handover the ring opens onto the next timer.
    const opening = act === 'handover';
    act = null;
    stage.className = opening ? `${stage.className} leaving` : '';
    if (opening) setTimeout(() => { if (act === null) stage.className = ''; }, 700);
  }

  function show(transition, config, currentIndex) {
    const settings = config?.settings?.show || {};
    const next = config?.settings?.playlists?.[currentIndex + 1];
    const nextAct = actFor(transition);
    stage.className = `active act-${nextAct} theme-${settings.theme || 'cinematic'}`;
    stage.classList.toggle('held', Boolean(transition.held));
    stage.style.setProperty('--progress', 1 - transition.remainingMs / transition.totalMs);

    const count = byId('stage-count');
    const seconds = Math.ceil(transition.remainingMs / 1000);
    byId('stage-ring').style.strokeDashoffset = RING_LENGTH * (1 - transition.remainingMs / transition.totalMs);
    if (seconds !== lastSecond) {
      lastSecond = seconds;
      count.textContent = seconds;
      // Restart the once-a-second animation some styles use.
      stage.classList.remove('tick');
      void stage.offsetWidth;
    }
    stage.classList.add('tick');

    if (nextAct !== act) {
      act = nextAct;
      if (nextAct === 'timeup') spellOut(byId('stage-message'), settings.timeUpMessage ?? "Time's up");
      if (nextAct === 'end') spellOut(byId('stage-message'), settings.endMessage || 'The end');
      fitText(byId('stage-message'));
    }

    const titleElement = byId('stage-title');
    const nextTitle = next?.title || 'Next item';
    if (titleElement.textContent !== nextTitle) titleElement.textContent = nextTitle;
    if (act === 'next' || act === 'handover') fitText(titleElement);
  }

  function stopPreview() {
    if (!preview) return;
    clearInterval(preview);
    preview = null;
    closing = false;
    hide();
  }

  // Runs the stage on its own clock, for a preview or the end of the show.
  function run(config, totalMs, ended) {
    stopPreview();
    closing = ended;
    const startedAt = Date.now();
    const step = () => {
      const remainingMs = totalMs - (Date.now() - startedAt);
      if (remainingMs <= 0) return stopPreview();
      show({ totalMs, remainingMs, held: false, ended }, config, 0);
    };
    preview = setInterval(step, 100);
    step();
  }

  // After the screen changes size.
  function refit() {
    const key = `${window.innerWidth}x${window.innerHeight}`;
    if (key === fittedFor) return;
    fittedFor = key;
    if (act) [byId('stage-message'), byId('stage-title')].forEach(fitText);
  }

  const playPreview = (config) =>
    run(config, Math.min(12, Math.max(3, config?.settings?.show?.transitionSec || 10)) * 1000, false);

  const playClosing = (config) => run(config, 10000, true);

  // "3 of 5" and a strip of segments while a playlist runs.
  function renderRundown(config, index, visible) {
    const playlist = config?.settings?.playlists || [];
    const rundown = byId('rundown');
    const on = visible && index >= 0 && index < playlist.length && playlist.length > 1;
    const changed = document.body.classList.contains('has-rundown') !== on;
    document.body.classList.toggle('has-rundown', on);
    rundown.hidden = !on;

    byId('rundown-count').textContent = on ? `${index + 1} of ${playlist.length}` : '';
    const strip = byId('rundown-strip');
    const count = on ? playlist.length : 0;
    while (strip.children.length > count) strip.lastChild.remove();
    while (strip.children.length < count) strip.appendChild(document.createElement('i'));
    [...strip.children].forEach((segment, at) => {
      segment.className = at < index ? 'done' : at === index ? 'current' : '';
    });
    return changed;
  }

  /* ---- Get Attention ---- */
  let running = [];
  let stopTimer = null;

  function stopAttention() {
    clearTimeout(stopTimer);
    running.forEach((animation) => animation.cancel());
    running = [];
    byId('attention').hidden = true;
  }

  function getAttention(options = {}) {
    stopAttention();
    if (options.stop) return;
    const { area = 'timer', strength = 'medium', color = '#ffffff', durationSec = 3, sound = true } = options;
    let effect = options.effect || 'shake';
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm && ['shake', 'zoom', 'strobe'].includes(effect)) effect = 'glow';

    const power = { low: 0.6, medium: 1, high: 1.8 }[strength] || 1;
    const overlay = byId('attention');
    const notes = byId('notes-container');
    const whole = area === 'screen';
    // With no notes on screen there is nothing to move, so use the timer.
    const target = whole
      ? document.querySelector('.content-wrapper')
      : area === 'notes' && notes.classList.contains('active') ? notes : byId('time');

    const loop = (element, frames, duration, extra = {}) =>
      running.push(element.animate(frames, { duration, iterations: Infinity, ...extra }));

    const move = (x, y) => ({ translate: `${x * power}vw ${y * power}vh` });
    if (effect === 'shake') {
      loop(target, [move(0, 0), move(-1, -0.6), move(1, 0.6), move(-1, 0.4), move(0, 0)], 250);
    } else if (effect === 'pulse') {
      loop(target, [{ scale: 1 }, { scale: 1 + 0.08 * power }, { scale: 1 }], 800, { easing: 'ease-in-out' });
    } else if (effect === 'zoom') {
      loop(target, [{ scale: 1 }, { scale: 1 + 0.18 * power, offset: 0.4 }, { scale: 1 + 0.18 * power, offset: 0.7 }, { scale: 1 }], 1600, { easing: 'ease-in-out' });
    }

    // Flashing stays under three times a second, to be safe for people with epilepsy.
    if (effect === 'flash' || effect === 'strobe') {
      const hard = effect === 'strobe';
      const frames = hard
        ? [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }]
        : [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }];
      if (whole) {
        overlay.hidden = false;
        overlay.style.background = color;
        overlay.style.boxShadow = 'none';
        overlay.style.mixBlendMode = 'normal';
        const peak = Math.min(1, 0.45 * power);
        loop(overlay, frames.map((frame) => ({ ...frame, opacity: frame.opacity * peak })), hard ? 400 : 900);
      } else {
        const lit = { color, textShadow: `0 0 ${4 * power}vh ${color}` };
        const dim = { opacity: hard ? 0.15 : 0.5 };
        loop(target, hard
          ? [lit, { ...lit, offset: 0.5 }, { ...dim, offset: 0.5 }, dim]
          : [{}, lit, {}], hard ? 400 : 900);
      }
    }

    if (effect === 'glow') {
      if (whole) {
        overlay.hidden = false;
        overlay.style.background = 'transparent';
        overlay.style.boxShadow = `inset 0 0 ${12 * power}vh ${4 * power}vh ${color}`;
        loop(overlay, [{ opacity: 0.35 }, { opacity: 1 }, { opacity: 0.35 }], 1200);
      } else {
        const glow = (size) => ({ filter: `drop-shadow(0 0 ${size * power}vh ${color})` });
        loop(target, [glow(0.5), glow(4), glow(0.5)], 1200);
      }
    }

    if (sound) {
      playBeep(1200, 0.1);
      setTimeout(() => playBeep(1200, 0.1), 150);
    }
    if (durationSec) stopTimer = setTimeout(stopAttention, durationSec * 1000);
  }

  return {
    show,
    hide,
    playPreview,
    playClosing,
    isClosing: () => closing,
    stopPreview,
    isPreviewing: () => Boolean(preview),
    renderRundown,
    refit,
    getAttention,
  };
}
