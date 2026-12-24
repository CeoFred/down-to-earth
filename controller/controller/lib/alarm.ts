// The sounds themselves live in alarm-sounds.js, which the host serves and the
// projector uses too.

export type AlarmSettings = { volume: number; repeat: number; output: "controller" | "projector" | "both" }

export const defaultAlarm: AlarmSettings = { volume: 80, repeat: 1, output: "controller" }

type Sounds = {
  list: { id: string; name: string }[]
  play: (id: string, options?: Partial<AlarmSettings>) => void
  stop: () => void
  unlock: () => Promise<void>
}

declare global {
  interface Window {
    DTESounds?: Sounds
  }
}

let loading: Promise<Sounds | undefined> | null = null

export function loadSounds() {
  if (typeof window === "undefined") return Promise.resolve(undefined)
  loading ??= new Promise((resolve) => {
    const script = document.createElement("script")
    script.src = "/alarm-sounds.js"
    script.onload = () => resolve(window.DTESounds)
    script.onerror = () => {
      loading = null
      resolve(undefined)
    }
    document.head.appendChild(script)
  })
  return loading
}

export function unlockAudio() {
  if (window.DTESounds) void window.DTESounds.unlock()
  else void loadSounds()
}

export function stopAlarm() {
  window.DTESounds?.stop()
}

export function playAlarm(id: string, alarm: Partial<AlarmSettings> = defaultAlarm) {
  void loadSounds().then((sounds) => sounds?.play(id, alarm))
}
