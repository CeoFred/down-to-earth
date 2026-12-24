// Times are typed as "1:30:00", "1h30m" or "90m" and shown as H:MM:SS or MM:SS.

export function formatTime(ms: number) {
  const totalSeconds = Math.floor(Math.abs(ms) / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const parts = [Math.floor((totalSeconds % 3600) / 60), totalSeconds % 60].map((part) => String(part).padStart(2, "0"))
  return (hours ? [String(hours), ...parts] : parts).join(":")
}

export function splitDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0))
  return { hours: Math.floor(safe / 3600), minutes: Math.floor((safe % 3600) / 60), seconds: safe % 60 }
}

export function joinDuration(parts: { hours?: number; minutes?: number; seconds?: number }) {
  return (Number(parts.hours) || 0) * 3600 + (Number(parts.minutes) || 0) * 60 + (Number(parts.seconds) || 0)
}

export function describeDuration(totalSeconds: number) {
  const { hours, minutes, seconds } = splitDuration(totalSeconds)
  const parts = [hours ? `${hours}h` : "", minutes ? `${minutes}m` : "", seconds ? `${seconds}s` : ""]
  return parts.filter(Boolean).join(" ") || "0s"
}

/** Seconds for a written duration, or null for anything else, bare numbers included. */
export function parseDuration(text: string): number | null {
  const value = text.trim().toLowerCase()

  if (/^\d+(:\d{1,2}){1,2}$/.test(value)) {
    return value.split(":").reduce((total, part) => total * 60 + Number(part), 0)
  }

  const match = value.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+)\s*s)?$/)
  if (!match || !value) return null
  const [, hours, minutes, seconds] = match
  return joinDuration({ hours: Number(hours), minutes: Number(minutes), seconds: Number(seconds) })
}

export const DEFAULT_ITEM_SECONDS = 300

/**
 * Reads lines such as "Worship 20m", "Sermon 1h 30m" or "Offering 5:00".
 * A bare number at the end means minutes.
 */
export function parseQuickAdd(text: string) {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*\d+[.)]\s+/, "").trim())
    .filter(Boolean)
    .map((line) => {
      const words = line.split(/\s+/)
      let seconds: number | null = null
      let used = 0

      // The longest ending that reads as a time wins, so "1h 30m" stays whole.
      for (let count = Math.min(3, words.length); count > 0 && seconds === null; count--) {
        seconds = parseDuration(words.slice(-count).join(" "))
        if (seconds !== null) used = count
      }
      if (seconds === null && /^\d+$/.test(words.at(-1) ?? "")) {
        seconds = Number(words.at(-1)) * 60
        used = 1
      }

      const title = words.slice(0, words.length - used).join(" ").replace(/[\s,;:\-–—]+$/, "")
      return { title: title || "Untitled timer", seconds: seconds ?? DEFAULT_ITEM_SECONDS }
    })
}
