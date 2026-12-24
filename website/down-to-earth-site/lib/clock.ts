/** Seconds as MM:SS. Time past zero is overtime, shown as +MM:SS like the app. */
export function formatClock(seconds: number) {
  const whole = Math.abs(Math.round(seconds))
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${seconds < 0 && whole > 0 ? "+" : ""}${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`
}

export type Stop = { top: number; seconds: number }

/**
 * The clock for a scroll position. Each stop holds a time, reached when its top
 * meets the top of the window, and the clock runs evenly between stops. It rests
 * at 00:00 for `hold` pixels so landing is easy to see before overtime starts.
 */
export function clockAt(stops: Stop[], y: number, hold = 260) {
  for (let i = 0; i < stops.length - 1; i++) {
    const { top, seconds } = stops[i]
    const next = stops[i + 1]
    if (y >= next.top) continue
    const from = seconds === 0 ? top + hold : top
    const progress = Math.max(0, (y - from) / (next.top - from))
    return Math.round(seconds + (next.seconds - seconds) * progress)
  }
  return stops.at(-1)?.seconds ?? 0
}
