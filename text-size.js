/**
 * Text sizes are stored as a slider position from 0 to 100 (or "auto"), so they
 * look the same on any screen. 50 is the default. Loaded by the app and the projector.
 */
(function (root) {
  // Each size grows geometrically, so 50 lands on the middle of min and max.
  const SIZES = {
    timerSize: { unit: 'vw', min: 12, max: 48, auto: 'min(34vw, 60vh)', cap: '75vh' },
    titleSize: { unit: 'vh', min: 2, max: 18, auto: 'min(9vh, 7vw)' },
    notesSize: { unit: 'vh', min: 1.5, max: 13.5, auto: 'min(6vh, 4.5vw)' },
    clockSize: { unit: 'vh', min: 6.8, max: 42.5, auto: 'min(17vh, 14vw)' },
    // The top half of the bar slider climbs much faster, up to a third of the screen.
    barHeight: { unit: 'vh', min: 0.28, mid: 1.11, max: 30 },
  };
  // Old sizes are converted as they looked on a 1920 by 1080 screen.
  const PIXELS = { px: 1, vw: 19.2, vh: 10.8, rem: 16, em: 16 };

  const midOf = (size) => size.mid || Math.sqrt(size.min * size.max);

  function lengthAt({ min, max, ...size }, position) {
    const mid = midOf({ min, max, ...size });
    return position <= 50 ? min * (mid / min) ** (position / 50) : mid * (max / mid) ** ((position - 50) / 50);
  }

  function sizeToCss(key, value) {
    const size = SIZES[key];
    // Sizes typed into the old controller are still CSS.
    if (!size || (typeof value === 'string' && value !== 'auto')) return value;
    if (value === 'auto') return size.auto || sizeToCss(key, 50);
    const position = Math.min(100, Math.max(0, Number(value) || 0));
    const length = `${+lengthAt(size, position).toFixed(2)}${size.unit}`;
    return size.cap ? `min(${length}, ${size.cap})` : length;
  }

  function cssToSize(key, css) {
    const size = SIZES[key];
    const match = String(css).trim().match(/^(\d+(?:\.\d+)?)(px|vw|vh|rem|em)?$/);
    if (!size || !match) return 50;
    const unit = match[2] || (key === 'barHeight' ? 'px' : size.unit);
    const length = (Number(match[1]) * PIXELS[unit]) / PIXELS[size.unit];
    const mid = midOf(size);
    const position = length <= mid
      ? (50 * Math.log(length / size.min)) / Math.log(mid / size.min)
      : 50 + (50 * Math.log(length / mid)) / Math.log(size.max / mid);
    return Math.round(Math.min(100, Math.max(0, position || 0)));
  }

  const api = { SIZES, sizeToCss, cssToSize };
  if (typeof module !== 'undefined') module.exports = api;
  else root.DTETextSize = api;
})(this);
