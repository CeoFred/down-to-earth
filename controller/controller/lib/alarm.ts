// Synthesised alarm tones, played when a timer reaches zero.

let context: AudioContext | null = null
let voices: OscillatorNode[] = []

function getContext() {
  if (!context && typeof window !== "undefined" && window.AudioContext) {
    context = new window.AudioContext()
  }
  return context
}

// Browsers keep audio suspended until the user has interacted with the page.
export function unlockAudio() {
  const audio = getContext()
  if (audio?.state === "suspended") void audio.resume()
}

export function stopAlarm() {
  voices.forEach((voice) => {
    voice.stop()
    voice.disconnect()
  })
  voices = []
}

type Tone = {
  wave: OscillatorType
  from: number
  to?: number
  start: number
  duration: number
  attack: number
  volume: number
}

function playTone(audio: AudioContext, tone: Tone) {
  const startAt = audio.currentTime + tone.start
  const endAt = startAt + tone.duration
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()

  oscillator.type = tone.wave
  oscillator.frequency.setValueAtTime(tone.from, startAt)
  if (tone.to) oscillator.frequency.exponentialRampToValueAtTime(tone.to, endAt)
  gain.gain.setValueAtTime(0, startAt)
  gain.gain.linearRampToValueAtTime(tone.volume, startAt + tone.attack)
  gain.gain.exponentialRampToValueAtTime(0.01, endAt)

  oscillator.connect(gain)
  gain.connect(audio.destination)
  oscillator.start(startAt)
  oscillator.stop(endAt)
  voices.push(oscillator)
}

export function playAlarm(type: string) {
  stopAlarm()
  if (type === "none") return

  const audio = getContext()
  if (!audio) return
  unlockAudio()

  if (type === "chime") {
    // C5, E5, G5, C6
    ;[523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      playTone(audio, { wave: "triangle", from: frequency, start: index * 0.15, duration: 1.5, attack: 0.05, volume: 0.6 })
    })
  } else if (type === "gong") {
    playTone(audio, { wave: "sine", from: 110, to: 55, start: 0, duration: 4, attack: 0.1, volume: 1 })
  } else {
    for (let start = 0; start < 7; start += 0.5) {
      playTone(audio, { wave: "sine", from: 880, to: 440, start, duration: 0.4, attack: 0.02, volume: 1 })
    }
  }
}
