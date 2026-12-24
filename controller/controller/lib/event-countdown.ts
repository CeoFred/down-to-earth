// The countdown to a date and time, as the host saves and reports it.

import type { Background } from "@/components/background-settings"
import type { Size } from "@/components/text-size"

export type EventLook = {
  background?: Background
  numberColor?: string
  numberSize?: Size
  numberFont?: string
  labelColor?: string
  labelSize?: Size
  labelFont?: string
}

export type AtZero = {
  type?: "none" | "text" | "image" | "video"
  text?: string
  file?: string
  /** Video only. */
  loop?: boolean
  after?: "black" | "text" | "frame"
}

export type EventItem = {
  id: string
  name: string
  /** A wall-clock time on the host: "YYYY-MM-DDTHH:mm:ss". */
  target: string
  label?: string
  labelPosition?: "above" | "below"
  look?: EventLook
  atZero?: AtZero
}

export type EventSaved = {
  items?: EventItem[]
  liveId?: string | null
  displayId?: number | null
  ndiEnabled?: boolean
}

export type EventView = { phase: "idle" | "counting" | "finished"; id: string | null; remainingMs: number }

export type EventStatus = {
  window: {
    active: boolean
    displayId?: number
    displayName?: string
    displays: { id: number; label: string; isPrimary: boolean; bounds: { width: number; height: number } }[]
  }
  ndi: { sending: boolean; receivers: number; sourceName: string; error: string | null }
}

export type EventApi = {
  getState: () => Promise<EventView>
  getStatus: () => Promise<EventStatus>
  save: (change: { items?: EventItem[]; liveId?: string | null }) => unknown
  control: (command: { action: "open" | "close" | "fullscreen" | "ndi"; displayId?: number; enabled?: boolean }) => unknown
  onUpdate: (cb: (view: EventView) => void) => void
  onStatus: (cb: (status: EventStatus) => void) => void
}

const pad = (number: number) => String(number).padStart(2, "0")

// The same format as the countdown screen.
export function formatRemaining(ms: number) {
  const total = Math.ceil(Math.max(0, ms) / 1000)
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const tail = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
  if (days) return `${days}d ${pad(hours)}:${tail}`
  return hours ? `${pad(hours)}:${tail}` : tail
}

export function toTarget(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

// A new countdown starts aimed at the next New Year.
export function newEventItem(): EventItem {
  const year = new Date().getFullYear() + 1
  return {
    // randomUUID is missing on the plain http address other devices use.
    id: `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: `New Year ${year}`,
    target: `${year}-01-01T00:00:00`,
    label: `until ${year}`,
    labelPosition: "above",
  }
}
