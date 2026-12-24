/**
 * Alarm sounds, generated on the spot, plus uploaded ones. Shared by the
 * controller and the projector so both play the same thing.
 */
(function (root) {
  // A note is [frequency, start, length, wave, volume, slide to].
  const seq = (frequencies, gap, length, wave, volume) =>
    frequencies.map((frequency, index) => [frequency, index * gap, length, wave, volume]);
  const repeat = (count, gap, notes) =>
    Array.from({ length: count }, (_, at) => notes.map(([f, start, ...rest]) => [f, at * gap + start, ...rest])).flat();

  const SOUNDS = {
    pulse: { name: 'Pulse', notes: repeat(6, 0.5, [[880, 0, 0.4, 'sine', 0.9, 440]]) },
    chime: { name: 'Chime', notes: seq([523.25, 659.25, 783.99, 1046.5], 0.15, 1.5, 'triangle', 0.5) },
    gong: { name: 'Gong', notes: [[110, 0, 4, 'sine', 1, 55], [164, 0, 3, 'sine', 0.4, 82]] },
    bell: { name: 'Bell', notes: [[880, 0, 2.5, 'sine', 0.7], [1760, 0, 1.2, 'sine', 0.3], [2637, 0, 0.7, 'sine', 0.15]] },
    digital: { name: 'Digital', notes: repeat(3, 0.8, seq([1568, 1568, 1568, 1568], 0.12, 0.08, 'square', 0.3)) },
    marimba: { name: 'Marimba', notes: repeat(2, 0.9, seq([523, 659, 784, 659], 0.14, 0.3, 'sine', 0.8)) },
    school: { name: 'School bell', notes: repeat(30, 0.07, [[1245, 0, 0.09, 'square', 0.25], [1865, 0, 0.09, 'triangle', 0.25]]) },
    horn: { name: 'Air horn', notes: [[233, 0, 1.6, 'sawtooth', 0.4], [294, 0, 1.6, 'sawtooth', 0.35], [349, 0, 1.6, 'sawtooth', 0.3]] },
    piano: { name: 'Soft piano', notes: [[261.6, 0, 2.5, 'triangle', 0.5], [329.6, 0.05, 2.5, 'triangle', 0.4], [392, 0.1, 2.5, 'triangle', 0.4]] },
    arpeggio: { name: 'Arpeggio', notes: seq([392, 493.9, 587.3, 784, 987.8, 1175], 0.1, 0.5, 'triangle', 0.5) },
    triple: { name: 'Triple beep', notes: seq([988, 988, 988], 0.3, 0.18, 'sine', 0.8) },
    siren: { name: 'Siren', notes: repeat(3, 1, [[600, 0, 0.5, 'sawtooth', 0.3, 1200], [1200, 0.5, 0.5, 'sawtooth', 0.3, 600]]) },
  };

  const PAUSE_BETWEEN = 0.5;
  let context = null;
  let stopCurrent = () => {};

  function getContext() {
    if (!context && root.AudioContext) context = new root.AudioContext();
    return context;
  }

  // Browsers keep audio suspended until the user has interacted with the page.
  function unlock() {
    const audio = getContext();
    return audio?.state === 'suspended' ? audio.resume() : Promise.resolve();
  }

  const isBlocked = () => getContext()?.state === 'suspended';

  function stop() {
    stopCurrent();
    stopCurrent = () => {};
  }

  // Plays one pass and returns how long it lasts, in seconds.
  function playNotes(audio, notes, level, voices) {
    let length = 0;
    for (const [frequency, start, duration, wave, volume, slideTo] of notes) {
      const at = audio.currentTime + start;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency, at);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, at + duration);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, volume * level), at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + duration);
      voices.push(oscillator);
      length = Math.max(length, start + duration);
    }
    return length;
  }

  /** id is a built-in sound, "file:<name>" for an upload, or "none". Repeat 0 = until stopped. */
  function play(id, { volume = 80, repeat: times = 1, mediaBase = '' } = {}) {
    stop();
    if (!id || id === 'none') return;
    const level = Math.min(100, Math.max(0, volume)) / 100;
    let left = times === 0 ? Infinity : times;

    if (id.startsWith('file:')) {
      const player = new Audio(`${mediaBase}/media/${encodeURIComponent(id.slice(5))}`);
      player.volume = level;
      player.addEventListener('ended', () => {
        if (--left > 0) void player.play();
      });
      player.play().catch(() => {});
      stopCurrent = () => player.pause();
      return;
    }

    const audio = getContext();
    const sound = SOUNDS[id] || SOUNDS.pulse;
    if (!audio) return;
    void unlock();
    let voices = [];
    let timer = null;
    const pass = () => {
      voices = [];
      const length = playNotes(audio, sound.notes, level, voices);
      if (--left > 0) timer = setTimeout(pass, (length + PAUSE_BETWEEN) * 1000);
    };
    pass();
    stopCurrent = () => {
      clearTimeout(timer);
      voices.forEach((voice) => {
        voice.stop();
        voice.disconnect();
      });
    };
  }

  const list = Object.entries(SOUNDS).map(([id, sound]) => ({ id, name: sound.name }));
  const api = { list, play, stop, unlock, isBlocked };
  if (typeof module !== 'undefined') module.exports = api;
  else root.DTESounds = api;
})(this);
