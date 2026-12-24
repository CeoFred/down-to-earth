/** Get Attention settings, limited to values the projector can show safely. */
const AREAS = ['timer', 'screen', 'notes'];
const EFFECTS = ['shake', 'flash', 'pulse', 'zoom', 'strobe', 'glow'];
const STRENGTHS = ['low', 'medium', 'high'];
const DEFAULT_ATTENTION = {
  area: 'timer',
  effect: 'shake',
  strength: 'medium',
  color: '#ffffff',
  durationSec: 3, // 0 = until stopped
  sound: true,
};

const oneOf = (value, list, fallback) => (list.includes(value) ? value : fallback);

function normalizeAttention(options, defaults = DEFAULT_ATTENTION) {
  const merged = { ...DEFAULT_ATTENTION, ...defaults, ...options };
  const seconds = Number(merged.durationSec);
  return {
    area: oneOf(merged.area, AREAS, DEFAULT_ATTENTION.area),
    effect: oneOf(merged.effect, EFFECTS, DEFAULT_ATTENTION.effect),
    strength: oneOf(merged.strength, STRENGTHS, DEFAULT_ATTENTION.strength),
    color: /^#[0-9a-f]{6}$/i.test(merged.color) ? merged.color : DEFAULT_ATTENTION.color,
    durationSec: seconds === 0 ? 0 : Math.min(30, Math.max(1, seconds || DEFAULT_ATTENTION.durationSec)),
    sound: merged.sound !== false,
  };
}

module.exports = { normalizeAttention, DEFAULT_ATTENTION };
