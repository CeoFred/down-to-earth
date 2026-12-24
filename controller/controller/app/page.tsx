"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowClockwise,
  ArrowsClockwise,
  BellRinging,
  Broadcast,
  Clock,
  Copy,
  DeviceMobile,
  Eye,
  EyeSlash,
  FloppyDisk,
  GlobeHemisphereWest,
  Lightning,
  Pause,
  Play,
  Plus,
  Power,
  Prohibit,
  PushPinSimple,
  SlidersHorizontal,
  SpeakerHigh,
  SpeakerSlash,
  Timer,
  Trash,
} from "@phosphor-icons/react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { AlarmSettings } from "@/components/alarm-settings"
import { Attention, defaultAttention, type AttentionFavorite, type AttentionOptions } from "@/components/attention"
import { BackgroundSettings, defaultBackground, type Background } from "@/components/background-settings"
import { CommitInput } from "@/components/commit-input"
import { EventCountdown } from "@/components/event-countdown"
import type { EventApi, EventSaved, EventStatus, EventView } from "@/lib/event-countdown"
import { ConnectLinks, type NetworkStatus } from "@/components/connect"
import { DelayPicker } from "@/components/delay-picker"
import { DurationInput } from "@/components/duration-input"
import { TextSize, type Size } from "@/components/text-size"
import { Playlist, type PlaylistItem } from "@/components/playlist"
import { defaultShow, ShowSettings, type Show } from "@/components/show-settings"
import { Toaster, useToastState } from "@/components/toaster"
import { UpdateBanner, UpdateCard } from "@/components/updates"
import { defaultAlarm, playAlarm, stopAlarm, unlockAudio, type AlarmSettings as Alarm } from "@/lib/alarm"
import type { MediaApi } from "@/lib/media"
import { copyToClipboard } from "@/lib/clipboard"
import { describeDuration, formatTime, joinDuration, parseDuration, splitDuration } from "@/lib/duration"
import { confirmSave, notify, setToastPrefs, type ToastPosition, type ToastSize } from "@/lib/notify"

type Appearance = {
  timerSize: Size
  timerColor: string
  timerFont: string
  titleSize: Size
  titleColor: string
  titleFont?: string
  notesSize: Size
  notesColor: string
  notesFont?: string
  clockSize: Size
  clockColor: string
  barColor: string
  barHeight: Size
  background?: Background
}

type Visibility = {
  showTimer: boolean
  showBar: boolean
  showClock: boolean
  showTitle: boolean
  showNotes: boolean
}

type Preset = {
  id: string
  title?: string
  hours?: number
  minutes: number
  seconds: number
  yellowSec?: number
  redSec?: number
}

type StageMessage = {
  id: string
  text: string
  color?: string
  bold?: boolean
  caps?: boolean
  flash?: boolean
  focus?: boolean
}

type RemoteDevice = {
  id: string
  deviceId: string
  ip?: string
  userAgent?: string
  type?: string
}

type ProjectorDisplay = {
  id: number
  label?: string
  isPrimary?: boolean
  bounds?: { width: number; height: number }
}

type ProjectorStatus = {
  active: boolean
  displayName?: string
  isExternal?: boolean
  isFullScreen?: boolean
  onScreen?: boolean
  displayId?: number
  displays?: ProjectorDisplay[]
  allDisplays?: ProjectorDisplay[]
}

type AppConfig = {
  customPresets?: Preset[]
  localUrl?: string
  hostUrl?: string
  tunnelUrl?: string | null
  settings: {
    autoAdvance: boolean
    startDelaySec?: number
    show?: Show
    attention?: AttentionOptions
    attentionFavorites?: AttentionFavorite[]
    ttsEnabled: boolean
    alarmSound: string
    alarm?: Alarm
    readPlaylistTitle: boolean
    ndiEnabled?: boolean
    eventCountdown?: EventSaved
    appearance: Appearance
    visibility: Visibility
    wrapUp: {
      yellowMs: number
      redMs: number
      flashOnRed: boolean
      flashOnOvertime: boolean
      soundOnYellow: boolean
      soundOnRed: boolean
    }
    securityPin?: string
    requirePinController?: boolean
    playlists?: PlaylistItem[]
    requirePinProjector?: boolean
    loginHours?: number
    networkAddress?: string
    blockedDevices?: string[]
    messages?: StageMessage[]
    activeMessageId?: string | null
    milestones?: number[]
    focusMode?: {
      enabled: boolean
      focusedItem: "timer" | "title" | "notes"
    }
  }
}

type TimerState = {
  remainingMs: number
  totalMs: number
  isRunning: boolean
  isPaused: boolean
  isStarting?: boolean
  transition?: { totalMs: number; remainingMs: number; held: boolean } | null
  attention?: AttentionOptions | null
  startsInMs?: number
  showEnded?: boolean
  network?: NetworkStatus
  isOvertime: boolean
  overtimeMs: number
  customTitle?: string
  customNotes?: string
  currentTitle?: string
  config?: AppConfig
  currentPlaylistIndex?: number
  activeWrapUp?: AppConfig["settings"]["wrapUp"] | null
  projectorStatus?: ProjectorStatus
  ndiStatus?: NdiStatus
}

type NdiStatus = {
  enabled: boolean
  sending: boolean
  receivers: number
  sourceName: string
  error: string | null
}

type TimerApi = MediaApi & {
  isRemote?: boolean
  /** Only the remote bridge; the app window has window.eventAPI. */
  event?: EventApi
  start: (data: unknown) => unknown
  pause: () => unknown
  resume: () => unknown
  reset: () => unknown
  seek?: (ms: number) => unknown
  flash?: (options?: AttentionOptions) => unknown
  stopFlash?: () => unknown
  onFlash?: (cb: (options?: AttentionOptions & { stop?: boolean }) => void) => void
  skipTransition?: () => unknown
  toggleHold?: () => unknown
  previewTransition?: () => unknown
  savePreset?: (preset: Preset) => unknown
  deletePreset?: (id: string) => unknown
  setTitle: (title: string) => unknown
  setNotes: (notes: unknown) => unknown
  saveSettings: (settings: Record<string, unknown>) => unknown
  getState: () => Promise<TimerState>
  onUpdate: (cb: (state: TimerState) => void) => void
  onConfigUpdate: (cb: (config: AppConfig) => void) => void
  onFinished?: (cb: () => void) => void
  onConnection?: (cb: (connected: boolean) => void) => void
  startTunnel?: () => Promise<string | null>
  stopTunnel?: () => Promise<boolean>
  refreshPin?: () => Promise<unknown>
  getDevices?: () => Promise<RemoteDevice[]>
  blockDevice?: (socketId: string, deviceId: string) => unknown
  unblockDevice?: (deviceId: string) => unknown
  onDevicesUpdate?: (cb: (devices: RemoteDevice[]) => void) => void
  onProjectorStatus?: (cb: (status: ProjectorStatus) => void) => void
  onSpeak?: (cb: (data: SpeechPayload) => void) => void
  onNdiStatus?: (cb: (status: NdiStatus) => void) => void
  controlProjector?: (action: string, data?: Record<string, unknown>) => unknown
  register?: (pin: string) => unknown
  onNetwork?: (cb: (network: NetworkStatus) => void) => void
  signOutAll?: () => unknown
  openExternal?: (url: string) => unknown
  copyText?: (text: string) => Promise<unknown>
}

type SpeechPayload = string | { text?: string }

declare global {
  interface Window {
    timerAPI?: TimerApi
    eventAPI?: EventApi
    io?: () => SocketLike
  }

  interface WindowEventMap {
    "timer:authRequired": CustomEvent<string | undefined>
    "timer:authSuccess": CustomEvent
  }
}

type SocketLike = {
  connected: boolean
  emit: (event: string, ...args: unknown[]) => void
  on: (event: string, cb: (...args: never[]) => void) => void
  once: (event: string, cb: (...args: never[]) => void) => void
}

const defaultAppearance: Appearance = {
  timerSize: 50,
  timerColor: "#ffffff",
  timerFont: "Outfit",
  titleSize: 50,
  titleColor: "#ffffff",
  titleFont: "Outfit",
  notesSize: 50,
  notesColor: "#ffffff",
  notesFont: "Outfit",
  clockSize: 50,
  clockColor: "#f2f2f2",
  barColor: "#3b82f6",
  barHeight: 50,
  background: defaultBackground,
}

const defaultVisibility: Visibility = {
  showTimer: true,
  showBar: true,
  showClock: false,
  showTitle: true,
  showNotes: true,
}

const fontOptions = [
  { value: "Outfit", label: "Rounded Display" },
  { value: "Inter", label: "Modern Sans" },
  { value: "Oswald", label: "Condensed" },
  { value: "Impact", label: "Heavy" },
  { value: "Georgia", label: "Serif" },
  { value: "ui-monospace", label: "Monospace" },
  { value: "system-ui", label: "System UI" },
]

const defaultConfig: AppConfig = {
  customPresets: [],
  tunnelUrl: null,
  settings: {
    autoAdvance: false,
    ttsEnabled: true,
    alarmSound: "pulse",
    readPlaylistTitle: true,
    appearance: defaultAppearance,
    visibility: defaultVisibility,
    wrapUp: {
      yellowMs: 60000,
      redMs: 30000,
      flashOnRed: true,
      flashOnOvertime: true,
      soundOnYellow: false,
      soundOnRed: true,
    },
    securityPin: "----",
    requirePinController: true,
    requirePinProjector: true,
    blockedDevices: [],
    messages: [],
    activeMessageId: null,
    milestones: [600, 300, 120, 60, 30],
    playlists: [],
    focusMode: {
      enabled: false,
      focusedItem: "timer",
    },
  },
}

function parseNumber(value: string | number | undefined, fallback = 0) {
  const next = Number.parseInt(String(value ?? ""), 10)
  return Number.isFinite(next) ? next : fallback
}

function itemSeconds(item: Pick<PlaylistItem, "hours" | "minutes" | "seconds">) {
  return Math.max(0, joinDuration(item))
}

function toHexColor(color: string) {
  const rgb = color.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/)
  if (!rgb) return color
  return `#${rgb.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`
}

function buildWrapUp(
  item: Pick<PlaylistItem, "yellowSec" | "redSec">,
  settings: AppConfig["settings"],
) {
  if (!item.yellowSec && !item.redSec) return null
  return {
    yellowMs: (item.yellowSec || 60) * 1000,
    redMs: (item.redSec || 30) * 1000,
    flashOnRed: settings.wrapUp?.flashOnRed ?? true,
    flashOnOvertime: settings.wrapUp?.flashOnOvertime ?? true,
    soundOnYellow: settings.wrapUp?.soundOnYellow ?? false,
    soundOnRed: settings.wrapUp?.soundOnRed ?? true,
  }
}

function formatMilestone(seconds: number) {
  return describeDuration(seconds)
}

function milestoneSpeech(totalSeconds: number) {
  const { hours, minutes, seconds } = splitDuration(totalSeconds)
  const say = (count: number, unit: string) => (count ? `${count} ${unit}${count === 1 ? "" : "s"}` : "")
  return `${[say(hours, "hour"), say(minutes, "minute"), say(seconds, "second")].filter(Boolean).join(" ")} remaining`
}

// A bare number means seconds.
function parseMilestones(value: string) {
  return value
    .split(",")
    .map((part) => parseDuration(part) ?? parseNumber(part.trim(), 0))
    .filter((seconds) => seconds > 0)
    .sort((a, b) => b - a)
}

function normalizeFontValue(value?: string) {
  const normalized = String(value || "Outfit").trim().replace(/^['"]|['"]$/g, "")
  return fontOptions.some((option) => option.value === normalized) ? normalized : "Outfit"
}

function deviceName(userAgent = "") {
  if (userAgent.includes("iPhone")) return "iPhone"
  if (userAgent.includes("Android")) return "Android"
  if (userAgent.includes("Macintosh")) return "Mac"
  if (userAgent.includes("Windows")) return "Windows"
  return "Remote device"
}

function displayOptionLabel(display: ProjectorDisplay, index: number, currentDisplayId?: number) {
  const label = display.label || `Display ${index + 1}`
  const resolution = display.bounds ? `${display.bounds.width}x${display.bounds.height}` : ""
  const meta = [
    display.isPrimary ? "Primary" : "",
    display.id === currentDisplayId ? "Current" : "",
  ].filter(Boolean)

  return [label, resolution, meta.join(" - ")].filter(Boolean).join(" - ")
}

function createRemoteTimerApi(): TimerApi | undefined {
  if (!window.io) return undefined

  const socket = window.io()
  // Asks the host to change something and waits to hear how it went.
  const request = (event: string, payload: unknown) =>
    new Promise((resolve) => {
      const timeout = setTimeout(() => resolve({ ok: false, error: "No reply from the host." }), 5000)
      socket.emit(event, payload, (reply: unknown) => {
        clearTimeout(timeout)
        resolve(reply)
      })
    })
  const getDeviceId = () => {
    const key = "remote_device_id"
    const saved = window.localStorage.getItem(key)
    if (saved) return saved
    const next = `dev-${Math.random().toString(36).slice(2, 11)}`
    window.localStorage.setItem(key, next)
    return next
  }

  const SESSION_KEY = "controller_session"
  const register = (proof: { pin?: string; token?: string }) =>
    socket.emit("register", { ...proof, clientType: "controller", deviceId: getDeviceId(), userAgent: navigator.userAgent })
  const resume = () => register({ token: window.localStorage.getItem(SESSION_KEY) || undefined })

  socket.on("connect", () => {
    socket.emit("timer:identify", { deviceId: getDeviceId(), userAgent: navigator.userAgent })
    socket.emit("timer:getState", (state: TimerState) => {
      if (state?.config?.settings?.requirePinController === false) {
        socket.emit("register", {
          pin: "",
          clientType: "controller",
          deviceId: getDeviceId(),
          userAgent: navigator.userAgent,
        })
        return
      }

      if (window.localStorage.getItem(SESSION_KEY)) return resume()

      window.dispatchEvent(new CustomEvent("timer:authRequired"))
    })
  })

  socket.on("registered", ({ success, error, token }: { success?: boolean; error?: string; token?: string }) => {
    if (success) {
      if (token) window.localStorage.setItem(SESSION_KEY, token)
      window.dispatchEvent(new CustomEvent("timer:authSuccess"))
    } else {
      window.localStorage.removeItem(SESSION_KEY)
      window.dispatchEvent(new CustomEvent("timer:authRequired", { detail: error }))
    }
  })

  socket.on("auth:error", (message: string) => {
    // A request can beat the login after a reconnect, so try the saved one first.
    if (message === "Authentication required" && window.localStorage.getItem(SESSION_KEY)) return resume()
    window.localStorage.removeItem(SESSION_KEY)
    window.dispatchEvent(new CustomEvent("timer:authRequired", { detail: message }))
  })

  return {
    isRemote: true,
    start: (data) => socket.emit("timer:start", data),
    pause: () => socket.emit("timer:pause"),
    resume: () => socket.emit("timer:resume"),
    reset: () => socket.emit("timer:reset"),
    seek: (ms) => socket.emit("timer:seek", ms),
    flash: (options) => socket.emit("timer:flash", options),
    stopFlash: () => socket.emit("timer:stopFlash"),
    onFlash: (cb) => socket.on("timer:flash", cb as never),
    skipTransition: () => socket.emit("timer:skipTransition"),
    toggleHold: () => socket.emit("timer:toggleHold"),
    previewTransition: () => socket.emit("timer:previewTransition"),
    mediaToken: () => request("timer:mediaToken", null),
    listMedia: () => request("timer:listMedia", null),
    deleteMedia: (name) => request("timer:deleteMedia", name),
    savePreset: (preset) => request("timer:savePreset", preset),
    deletePreset: (id) => request("timer:deletePreset", id),
    setTitle: (title) => socket.emit("timer:setTitle", title),
    setNotes: (notes) => socket.emit("timer:setNotes", notes),
    saveSettings: (settings) => request("timer:saveSettings", settings),
    getState: () =>
      new Promise((resolve) => {
        socket.emit("timer:getState", (state: TimerState) => resolve(state))
        socket.once("timer:state", (state: TimerState) => resolve(state))
        setTimeout(() => resolve({ ...emptyState, config: defaultConfig }), 1500)
      }),
    onUpdate: (cb) => socket.on("timer:update", cb as never),
    onConfigUpdate: (cb) => socket.on("timer:configUpdate", cb as never),
    onFinished: (cb) => socket.on("timer:finished", cb as never),
    startTunnel: () =>
      new Promise((resolve) => {
        socket.once("timer:tunnelResult", (result: { success?: boolean; url?: string }) => resolve(result?.url || null))
        socket.emit("timer:startTunnel")
      }),
    stopTunnel: () =>
      new Promise((resolve) => {
        socket.once("timer:tunnelStopped", () => resolve(true))
        socket.emit("timer:stopTunnel")
      }),
    refreshPin: () => new Promise((resolve) => socket.emit("timer:refreshPin", resolve)),
    getDevices: () =>
      new Promise((resolve) => {
        socket.once("timer:devicesUpdate", (devices: RemoteDevice[]) => resolve(devices || []))
        socket.emit("timer:getDevices")
      }),
    blockDevice: (socketId, deviceId) => request("timer:blockDevice", { socketId, deviceId }),
    unblockDevice: (deviceId) => request("timer:unblockDevice", deviceId),
    onConnection: (cb) => {
      socket.on("connect", () => cb(true))
      socket.on("disconnect", () => cb(false))
    },
    onDevicesUpdate: (cb) => socket.on("timer:devicesUpdate", cb as never),
    onProjectorStatus: (cb) => socket.on("timer:projectorStatus", cb as never),
    onSpeak: (cb) => socket.on("timer:speak", cb as never),
    onNdiStatus: (cb) => socket.on("timer:ndiStatus", cb as never),
    controlProjector: (action, data) => socket.emit("timer:controlProjector", action, data),
    event: {
      getState: () => new Promise((resolve) => socket.emit("event:getState", resolve)),
      getStatus: () => new Promise((resolve) => socket.emit("event:getStatus", resolve)),
      save: (change) => request("event:save", change),
      control: (command) => request("event:output", command),
      onUpdate: (cb) => socket.on("event:update", cb as never),
      onStatus: (cb) => socket.on("event:status", cb as never),
    },
    register: (pin) => register({ pin }),
    onNetwork: (cb) => socket.on("timer:network", cb as never),
    signOutAll: () => socket.emit("timer:signOutAll"),
  }
}

const emptyState: TimerState = {
  remainingMs: 0,
  totalMs: 0,
  isRunning: false,
  isPaused: false,
  isOvertime: false,
  overtimeMs: 0,
  config: defaultConfig,
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}

function VisibilityRow({
  label,
  checked,
  onCheckedChange,
  icon,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  icon: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border bg-background/40 px-3 py-2">
      <div className="flex items-center gap-2 text-sm">
        {icon}
        {label}
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}

export default function Page() {
  const [api, setApi] = useState<TimerApi | null>(null)
  const [state, setState] = useState<TimerState>(emptyState)
  const [config, setConfig] = useState<AppConfig>(defaultConfig)
  const [duration, setDuration] = useState(300)
  const [title, setTitle] = useState("")
  const [notes, setNotes] = useState("")
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const [visibility, setVisibility] = useState<Visibility>(defaultVisibility)
  const [connection, setConnection] = useState("Connecting")
  const [devices, setDevices] = useState<RemoteDevice[]>([])
  const [projectorStatus, setProjectorStatus] = useState<ProjectorStatus>({ active: false, displays: [] })
  const [ndiStatus, setNdiStatus] = useState<NdiStatus | null>(null)
  const [eventApi, setEventApi] = useState<EventApi>()
  const [eventView, setEventView] = useState<EventView | null>(null)
  const [eventStatus, setEventStatus] = useState<EventStatus | null>(null)
  const [muted, setMuted] = useState(false)
  const [network, setNetwork] = useState<NetworkStatus>()
  const [lostConnection, setLostConnection] = useState(false)
  const [attentionActive, setAttentionActive] = useState(false)
  const attentionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const notificationPrefs = useToastState()
  const [authRequired, setAuthRequired] = useState(false)
  const [authError, setAuthError] = useState("")
  const [pinDraft, setPinDraft] = useState("")
  const [dragMs, setDragMs] = useState<number | null>(null)
  const [dragStartSeconds, setDragStartSeconds] = useState<number | null>(null)
  const [timerYellowSec, setTimerYellowSec] = useState("60")
  const [timerRedSec, setTimerRedSec] = useState("30")
  const mutedRef = useRef(muted)
  const configRef = useRef(config)
  const lastMilestoneRef = useRef<number | null>(null)
  const wasOvertimeRef = useRef(false)
  const appearanceRef = useRef(appearance)
  const appearanceEditedAtRef = useRef(0)
  const appearanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    mutedRef.current = muted
    if (muted) stopAlarm()
  }, [muted])

  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio)
    window.addEventListener("keydown", unlockAudio)
    return () => {
      window.removeEventListener("pointerdown", unlockAudio)
      window.removeEventListener("keydown", unlockAudio)
      stopAlarm()
    }
  }, [])

  useEffect(() => {
    configRef.current = config
  }, [config])

  const speak = useCallback((data: SpeechPayload) => {
    const text = typeof data === "string" ? data : data?.text
    const phrase = String(text || "").trim()
    if (!phrase || mutedRef.current || !configRef.current.settings.ttsEnabled || !window.speechSynthesis) return

    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(phrase)
    utterance.rate = 0.9
    utterance.pitch = 1
    window.speechSynthesis.speak(utterance)
  }, [])

  const followTimer = useCallback(
    (next: TimerState) => {
      // Stopping or restarting silences the alarm; the show moving on does not.
      if ((wasOvertimeRef.current && !next.isOvertime && !next.showEnded) || (!next.isRunning && !next.showEnded)) stopAlarm()
      wasOvertimeRef.current = next.isOvertime
      if (!next.isRunning || next.isOvertime || next.isStarting) {
        lastMilestoneRef.current = null
        return
      }

      const remaining = Math.floor(next.remainingMs / 1000)
      if (remaining !== lastMilestoneRef.current && configRef.current.settings.milestones?.includes(remaining)) {
        lastMilestoneRef.current = remaining
        speak(milestoneSpeech(remaining))
      }
    },
    [speak],
  )

  const receiveAppearance = useCallback((saved: Appearance) => {
    if (Date.now() - appearanceEditedAtRef.current < 800) return
    appearanceRef.current = { ...defaultAppearance, ...saved }
    setAppearance(appearanceRef.current)
  }, [])

  const trackAttention = useCallback((options?: (AttentionOptions & { stop?: boolean }) | null) => {
    if (attentionTimerRef.current) clearTimeout(attentionTimerRef.current)
    const active = Boolean(options && !options.stop)
    setAttentionActive(active)
    if (active && options?.durationSec) {
      attentionTimerRef.current = setTimeout(() => setAttentionActive(false), options.durationSec * 1000)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    let retry: ReturnType<typeof setTimeout> | undefined

    const setup = () => {
      const bridge = window.timerAPI || createRemoteTimerApi()
      if (!bridge) {
        retry = setTimeout(setup, 250)
        return
      }

      if (cancelled) return
      setApi(bridge)
      setConnection(bridge.isRemote ? "Remote" : "Local")
      bridge.onUpdate((nextState) => {
        followTimer(nextState)
        setState(nextState)
        if (nextState.projectorStatus) setProjectorStatus(nextState.projectorStatus)
        if (nextState.config) {
          setConfig(nextState.config)
          receiveAppearance(nextState.config.settings.appearance)
          setVisibility({ ...defaultVisibility, ...nextState.config.settings.visibility })
        }
      })
      bridge.onConfigUpdate((nextConfig) => {
        setConfig(nextConfig)
        receiveAppearance(nextConfig.settings.appearance)
        setVisibility({ ...defaultVisibility, ...nextConfig.settings.visibility })
      })
      bridge.onDevicesUpdate?.(setDevices)
      bridge.onConnection?.((connected) => setLostConnection(!connected))
      bridge.onProjectorStatus?.(setProjectorStatus)
      bridge.onFlash?.(trackAttention)
      bridge.onNetwork?.(setNetwork)
      bridge.onSpeak?.(speak)
      bridge.onNdiStatus?.(setNdiStatus)
      // Listened to here, not in the tab, so switching tabs adds no listeners.
      const events = bridge.event ?? window.eventAPI
      if (events) {
        setEventApi(events)
        events.onUpdate(setEventView)
        events.onStatus(setEventStatus)
        events.getState().then(setEventView)
        events.getStatus().then(setEventStatus)
      }
      bridge.onFinished?.(() => {
        const { alarmSound, alarm = defaultAlarm } = configRef.current.settings
        if (!mutedRef.current && alarm.output !== "projector") playAlarm(alarmSound, alarm)
        speak("Time is up")
      })
      bridge.getState().then((nextState) => {
        trackAttention(nextState.attention)
        setNetwork(nextState.network)
        if (cancelled) return
        setState(nextState)
        if (nextState.projectorStatus) setProjectorStatus(nextState.projectorStatus)
        if (nextState.ndiStatus) setNdiStatus(nextState.ndiStatus)
        const nextConfig = nextState.config || defaultConfig
        setConfig(nextConfig)
        receiveAppearance(nextConfig.settings.appearance)
        setVisibility({ ...defaultVisibility, ...nextConfig.settings.visibility })
        setTitle(nextState.currentTitle || nextState.customTitle || "")
        setNotes(String(nextState.customNotes || ""))
      })
      bridge.getDevices?.().then(setDevices)
    }

    setup()
    return () => {
      cancelled = true
      if (retry) clearTimeout(retry)
    }
  }, [speak, followTimer, receiveAppearance, trackAttention])

  const startsIn = state.isStarting ? Math.ceil((state.startsInMs || 0) / 1000) : 0
  const displayTime = state.isOvertime ? `-${formatTime(state.overtimeMs)}` : formatTime(state.remainingMs)
  const progress = useMemo(() => {
    if (!state.totalMs) return 0
    if (state.isOvertime) return 100
    return Math.min(100, Math.max(0, (1 - state.remainingMs / state.totalMs) * 100))
  }, [state.isOvertime, state.remainingMs, state.totalMs])
  const elapsedMs = state.isOvertime ? state.totalMs : Math.max(0, state.totalMs - state.remainingMs)
  const timerLive = state.isRunning || state.isPaused
  const draftSeconds = duration
  // While setting a duration the range is at least an hour, and holds still during a drag.
  const sliderMax = timerLive
    ? Math.max(state.totalMs, 1000)
    : Math.max(1, Math.ceil((dragStartSeconds ?? draftSeconds) / 3600)) * 3600 * 1000
  const sliderValue = dragMs ?? (timerLive ? elapsedMs : draftSeconds * 1000)

  const moveSlider = (value: number) => {
    setDragMs(value)
    if (timerLive) return
    setDragStartSeconds((current) => current ?? draftSeconds)
    setDuration(Math.floor(value / 1000))
  }

  const releaseSlider = (value: number) => {
    setDragMs(null)
    setDragStartSeconds(null)
    if (!timerLive) return
    const remainingMs = Math.max(0, state.totalMs - value)
    // Show the new position now rather than after the reply arrives.
    setState((current) => ({ ...current, remainingMs, isOvertime: remainingMs === 0, overtimeMs: 0 }))
    api?.seek?.(remainingMs)
  }

  const playlist = config.settings.playlists || []
  const presets = config.customPresets || []
  const messages = config.settings.messages || []
  const activePlaylistIndex = state.currentPlaylistIndex ?? -1
  const linkBase = config.tunnelUrl || config.localUrl || ""
  const projectorDisplays = projectorStatus.displays?.length
    ? projectorStatus.displays
    : projectorStatus.allDisplays || []
  const selectedProjectorDisplayId = projectorStatus.displayId ?? projectorDisplays[0]?.id

  useEffect(() => {
    const requireAuth = (event: CustomEvent<string | undefined>) => {
      setAuthRequired(true)
      setAuthError(event.detail || "")
    }
    const authSuccess = () => {
      setAuthRequired(false)
      setAuthError("")
      setPinDraft("")
    }
    window.addEventListener("timer:authRequired", requireAuth)
    window.addEventListener("timer:authSuccess", authSuccess)
    return () => {
      window.removeEventListener("timer:authRequired", requireAuth)
      window.removeEventListener("timer:authSuccess", authSuccess)
    }
  }, [])

  const updateSettings = (patch: Partial<AppConfig["settings"]>) => {
    setConfig((current) => ({
      ...current,
      settings: {
        ...current.settings,
        ...patch,
      },
    }))
  }

  // Every change saves at once and is confirmed by the host.
  const changeSettings = (patch: Partial<AppConfig["settings"]>, label = "Settings") => {
    updateSettings(patch)
    confirmSave(label, api?.saveSettings(patch))
  }

  const saveVisibility = (next: Visibility) => {
    setVisibility(next)
    changeSettings({ visibility: next }, "Screen")
  }

  const cleanAppearance = (draft: Appearance): Appearance => ({
    ...draft,
    timerFont: normalizeFontValue(draft.timerFont),
    titleFont: normalizeFontValue(draft.titleFont),
    notesFont: normalizeFontValue(draft.notesFont),
  })

  // Applies as you go: at most one save every 100ms while dragging a color.
  const updateAppearance = (patch: Partial<Appearance>) => {
    appearanceRef.current = { ...appearanceRef.current, ...patch }
    appearanceEditedAtRef.current = Date.now()
    setAppearance(appearanceRef.current)
    if (appearanceTimerRef.current) return
    appearanceTimerRef.current = setTimeout(() => {
      appearanceTimerRef.current = null
      confirmSave("Appearance", api?.saveSettings({ appearance: cleanAppearance(appearanceRef.current) }))
    }, 100)
  }

  const startTimer = () => {
    const ms = duration * 1000
    const wrapUp = buildWrapUp(
      {
        yellowSec: parseNumber(timerYellowSec, 0),
        redSec: parseNumber(timerRedSec, 0),
      },
      config.settings,
    )
    api?.setTitle(title)
    api?.setNotes(notes)
    api?.start({ ms, title, notes, wrapUp })
  }

  const runPlaylistItem = (item: PlaylistItem, index: number) => {
    setDuration(itemSeconds(item))
    setTitle(item.title)
    setNotes(item.notes || "")
    api?.setTitle(item.title)
    api?.setNotes(item.notes || "")
    api?.start({
      ms: itemSeconds(item) * 1000,
      index,
      title: item.title,
      notes: item.notes || "",
      wrapUp: buildWrapUp(item, config.settings),
    })
  }

  const savePlaylist = (next: PlaylistItem[]) => {
    setConfig((current) => ({ ...current, settings: { ...current.settings, playlists: next } }))
    return api?.saveSettings({ playlists: next })
  }

  const applyPreset = (preset: Preset) => {
    setDuration(itemSeconds(preset))
    setTitle(preset.title || "")
    setTimerYellowSec(String(preset.yellowSec || Math.floor((config.settings.wrapUp.yellowMs || 60000) / 1000)))
    setTimerRedSec(String(preset.redSec || Math.floor((config.settings.wrapUp.redMs || 30000) / 1000)))
  }

  const saveCurrentPreset = () => {
    confirmSave(
      "Preset",
      api?.savePreset?.({
        id: Date.now().toString(),
        ...splitDuration(duration),
        title: title || describeDuration(duration),
        yellowSec: Math.max(0, parseNumber(timerYellowSec, 0)),
        redSec: Math.max(0, parseNumber(timerRedSec, 0)),
      }),
    )
  }

  const showMessage = (message: StageMessage) => {
    confirmSave("Stage message", api?.saveSettings({ activeMessageId: message.id }))
    api?.setNotes(message)
  }

  const saveMessages = (next: StageMessage[], activeMessageId = config.settings.activeMessageId) => {
    confirmSave("Messages", api?.saveSettings({ messages: next, activeMessageId }))
    setConfig((current) => ({
      ...current,
      settings: { ...current.settings, messages: next, activeMessageId },
    }))
  }

  const updateMessage = (id: string, patch: Partial<StageMessage>) => {
    const next = messages.map((message) => (message.id === id ? { ...message, ...patch } : message))
    saveMessages(next)
    const active = next.find((message) => message.id === id && config.settings.activeMessageId === id)
    if (active) api?.setNotes(active)
  }

  const addMessage = () => {
    const nextMessage: StageMessage = {
      id: Date.now().toString(),
      text: "New message",
      color: "#ffffff",
      bold: true,
      caps: false,
      flash: false,
      focus: false,
    }
    saveMessages([...messages, nextMessage])
  }

  const clearMessage = () => {
    api?.setNotes("")
    confirmSave("Stage message", api?.saveSettings({ activeMessageId: null }))
    setConfig((current) => ({ ...current, settings: { ...current.settings, activeMessageId: null } }))
  }

  const deleteMessage = (id: string) => {
    const wasActive = config.settings.activeMessageId === id
    saveMessages(messages.filter((message) => message.id !== id), wasActive ? null : config.settings.activeMessageId)
    if (wasActive) api?.setNotes("")
  }

  const copyText = async (value: string, label: string) => {
    const copied = await copyToClipboard(value)
    if (copied) notify("success", `${label} copied`, "copy")
    else notify("error", `Couldn't copy the ${label}. Select it and copy it by hand.`, "copy")
  }

  const resetAppearance = () => {
    if (appearanceTimerRef.current) clearTimeout(appearanceTimerRef.current)
    appearanceTimerRef.current = null
    appearanceEditedAtRef.current = 0
    appearanceRef.current = defaultAppearance
    setAppearance(defaultAppearance)
    changeSettings(
      { appearance: defaultAppearance, focusMode: { enabled: false, focusedItem: "timer" } },
      "Appearance",
    )
  }

  const show = { ...defaultShow, ...config.settings.show }
  const transition = state.transition
  const upNext = playlist[activePlaylistIndex + 1]

  const updateFocusMode = (patch: Partial<NonNullable<AppConfig["settings"]["focusMode"]>>) => {
    changeSettings(
      {
        focusMode: {
          enabled: config.settings.focusMode?.enabled ?? false,
          focusedItem: config.settings.focusMode?.focusedItem ?? "timer",
          ...patch,
        },
      },
      "Appearance",
    )
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 lg:p-6">
        <header className="flex flex-col gap-3 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="gap-1">
                <Broadcast className="size-3.5" />
                {connection}
              </Badge>
              <Badge variant={state.isRunning ? "default" : "secondary"}>
                {state.isStarting ? "Starting" : state.isRunning ? "Running" : state.isPaused ? "Paused" : "Idle"}
              </Badge>
              {projectorStatus.active && (
                <Badge variant={projectorStatus.isExternal && projectorStatus.onScreen ? "outline" : "destructive"}>
                  {!projectorStatus.onScreen
                    ? "Projector hidden"
                    : projectorStatus.isExternal
                      ? "Projector on screen"
                      : "Projector not on external display"}
                </Badge>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">Down to Earth</h1>
            <p className="text-sm text-muted-foreground">Production timer controller</p>
          </div>

          <div className="grid min-w-0 gap-2 rounded-xl border bg-card px-4 py-3 text-right">
            {state.isStarting && <div className="text-sm font-medium text-amber-400">Starting in {startsIn}</div>}
            <div className="text-5xl font-semibold tabular-nums tracking-tight">{displayTime}</div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </header>

        {lostConnection && (
          <div role="alert" className="rounded-xl bg-red-600 px-4 py-3 text-center text-base font-semibold text-white">
            Lost connection to the host. Reconnecting…
          </div>
        )}
        {projectorStatus.active && !projectorStatus.onScreen && (
          <div role="alert" className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-amber-400 px-4 py-3 text-base font-semibold text-black">
            The projector is hidden. The audience cannot see the timer.
            <Button variant="secondary" onClick={() => api?.controlProjector?.("focus")}>
              Bring to front
            </Button>
          </div>
        )}

        {transition && (
          <div role="status" aria-label="Transition" className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground">
            <span>
              {transition.held ? "Holding before" : "Up next:"} {upNext?.title} · {Math.ceil(transition.remainingMs / 1000)}s
            </span>
            <Button variant="secondary" onClick={() => api?.toggleHold?.()}>
              {transition.held ? "Resume" : "Hold"}
            </Button>
            <Button variant="secondary" onClick={() => api?.skipTransition?.()}>
              Start now
            </Button>
          </div>
        )}

        <UpdateBanner />

        <Tabs defaultValue="timer" className="grid gap-4">
          <TabsList className="grid h-auto! w-full grid-cols-3 md:grid-cols-7 lg:w-fit">
            <TabsTrigger value="timer">Timer</TabsTrigger>
            <TabsTrigger value="playlist">Playlist</TabsTrigger>
            <TabsTrigger value="countdown">Countdown</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
            <TabsTrigger value="connect">Connect</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="timer">
            <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Run Timer</CardTitle>
                  <CardDescription>Set a duration and send it to every connected display.</CardDescription>
                  <CardAction>
                    <Attention
                      options={{ ...defaultAttention, ...config.settings.attention }}
                      favorites={config.settings.attentionFavorites || []}
                      active={attentionActive}
                      onFire={(options) => api?.flash?.(options)}
                      onStop={() => api?.stopFlash?.()}
                      onChange={(attention) => changeSettings({ attention }, "Attention")}
                      onFavorites={(attentionFavorites) => changeSettings({ attentionFavorites }, "Favorites")}
                    />
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="rounded-lg border bg-muted/25 p-3">
                    <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span>
                        {state.isStarting
                          ? `Starting in ${startsIn}`
                          : timerLive
                            ? `${formatTime(sliderValue)} elapsed`
                            : `Drag to set the time: ${formatTime(sliderValue)}`}
                      </span>
                      <span>
                        {timerLive ? `${formatTime(Math.max(0, state.totalMs - sliderValue))} left` : formatTime(sliderMax)}
                      </span>
                    </div>
                    <Slider
                      className="py-2"
                      aria-label={timerLive ? "Timer position" : "Timer duration"}
                      value={[sliderValue]}
                      min={0}
                      max={sliderMax}
                      step={timerLive ? 1000 : 30000}
                      disabled={state.isStarting || (timerLive && !api?.seek)}
                      onValueChange={([value]) => moveSlider(value)}
                      onValueCommit={([value]) => releaseSlider(value)}
                    />
                  </div>
                  <DurationInput value={duration} onChange={setDuration} />
                  <Field label="Title">
                    <Input
                      value={title}
                      placeholder="e.g. Main session"
                      onChange={(event) => {
                        setTitle(event.target.value)
                        api?.setTitle(event.target.value)
                      }}
                    />
                  </Field>

                  <div className="grid grid-cols-3 gap-2">
                    <Button className="h-11" onClick={startTimer}>
                      <Play />
                      {state.isRunning || state.isPaused ? "Restart" : "Start"}
                    </Button>
                    <Button
                      className="h-11"
                      variant="secondary"
                      disabled={!state.isRunning && !state.isPaused}
                      onClick={() => (state.isPaused ? api?.resume() : api?.pause())}
                    >
                      {state.isPaused ? <Play /> : <Pause />}
                      {state.isPaused ? "Resume" : "Pause"}
                    </Button>
                    <Button className="h-11" variant="outline" onClick={() => api?.reset()}>
                      <ArrowClockwise />
                      Reset
                    </Button>
                  </div>
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Quick presets</Label>
                      <Button variant="ghost" size="sm" onClick={saveCurrentPreset}>
                        <FloppyDisk />
                        Save
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                      {[5, 10, 20, 30, 45, 60].map((presetMinutes) => (
                        <Button
                          key={presetMinutes}
                          variant="secondary"
                          onClick={() => setDuration(presetMinutes * 60)}
                        >
                          {describeDuration(presetMinutes * 60)}
                        </Button>
                      ))}
                    </div>
                    {presets.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {presets.map((preset) => (
                          <div key={preset.id} className="flex items-center gap-2 rounded-lg border bg-background/40 p-2">
                            <button className="min-w-0 flex-1 text-left" onClick={() => applyPreset(preset)}>
                              <div className="truncate text-sm font-medium">{preset.title || "Preset"}</div>
                              <div className="text-xs text-muted-foreground">{describeDuration(itemSeconds(preset))}</div>
                            </button>
                            <Button variant="ghost" size="icon" onClick={() => confirmSave("Preset list", api?.deletePreset?.(preset.id))} title="Delete preset">
                              <Trash />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Rundown</CardTitle>
                  <CardDescription>Saved playlist items from the current production file.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-72 pr-3">
                    <div className="grid gap-2">
                      {(config.settings.playlists || []).length === 0 ? (
                        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                          No playlist items yet.
                        </div>
                      ) : (
                        playlist.map((item, index) => (
                          <div key={item.id ?? index} className="rounded-lg border bg-background/40 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="truncate font-medium">{item.title || "Untitled"}</div>
                                <div className="text-xs text-muted-foreground">
                                  {describeDuration(itemSeconds(item))}
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => runPlaylistItem(item, index)}
                              >
                                <Play />
                                Run
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="playlist">
            <Playlist
              items={playlist}
              activeIndex={activePlaylistIndex}
              isRunning={state.isRunning}
              isPaused={state.isPaused}
              isStarting={Boolean(state.isStarting)}
              remainingMs={state.remainingMs}
              totalMs={state.totalMs}
              isOvertime={state.isOvertime}
              overtimeMs={state.overtimeMs}
              autoAdvance={config.settings.autoAdvance}
              transitionSec={show.showTransition ? show.transitionSec : 0}
              defaultYellowSec={Math.floor((config.settings.wrapUp.yellowMs || 60000) / 1000)}
              defaultRedSec={Math.floor((config.settings.wrapUp.redMs || 30000) / 1000)}
              onSave={savePlaylist}
              onRun={runPlaylistItem}
              onPauseResume={() => (state.isPaused ? api?.resume() : api?.pause())}
              onRename={(name) => api?.setTitle(name)}
            />
            <div className="mt-4">
              <ShowSettings
                show={show}
                autoAdvance={config.settings.autoAdvance}
                isRunning={state.isRunning}
                onChange={(patch) => changeSettings({ show: { ...show, ...patch } }, "Show settings")}
                onPreview={() => api?.previewTransition?.()}
              />
            </div>
          </TabsContent>

          <TabsContent value="messages">
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Production Notes</CardTitle>
                  <CardDescription>Send live stage cues to the projector.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <Textarea
                    className="min-h-40 resize-none"
                    value={notes}
                    placeholder="Type a stage note..."
                    onChange={(event) => {
                      setNotes(event.target.value)
                      api?.setNotes(event.target.value)
                    }}
                  />
                  <div className="flex justify-end">
                    <Button variant="outline" onClick={() => api?.setNotes("")}>
                      Clear Notes
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Message Library</CardTitle>
                  <CardDescription>Reusable stage messages with emphasis controls.</CardDescription>
                  <CardAction>
                    <Button variant="outline" onClick={addMessage}>
                      <Plus />
                      Add
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-3">
                  {messages.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                      No saved messages yet.
                    </div>
                  ) : (
                    messages.map((message) => {
                      const isActive = config.settings.activeMessageId === message.id
                      return (
                        <div
                          key={message.id}
                          className={`grid gap-3 rounded-lg border p-3 ${isActive ? "border-primary bg-primary/5" : "bg-background/40"}`}
                        >
                          <Textarea
                            value={message.text}
                            className="min-h-20 resize-none"
                            onChange={(event) => updateMessage(message.id, { text: event.target.value })}
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              className="h-9 w-14 p-1"
                              type="color"
                              value={message.color || "#ffffff"}
                              onChange={(event) => updateMessage(message.id, { color: event.target.value })}
                            />
                            <Button
                              size="sm"
                              variant={message.bold ? "default" : "outline"}
                              onClick={() => updateMessage(message.id, { bold: !message.bold })}
                            >
                              Bold
                            </Button>
                            <Button
                              size="sm"
                              variant={message.caps ? "default" : "outline"}
                              onClick={() => updateMessage(message.id, { caps: !message.caps })}
                            >
                              Caps
                            </Button>
                            <Button
                              size="sm"
                              variant={message.flash ? "default" : "outline"}
                              onClick={() => updateMessage(message.id, { flash: !message.flash })}
                            >
                              Flash
                            </Button>
                            <Button
                              size="sm"
                              variant={message.focus ? "default" : "outline"}
                              onClick={() => updateMessage(message.id, { focus: !message.focus })}
                            >
                              Focus
                            </Button>
                            <div className="ml-auto flex gap-2">
                              <Button size="sm" onClick={() => showMessage(message)}>
                                <PushPinSimple />
                                Show
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => deleteMessage(message.id)}
                                title="Delete message"
                              >
                                <Trash />
                              </Button>
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <Button variant="outline" onClick={clearMessage}>
                    <EyeSlash />
                    Hide Active Message
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="appearance">
            <div className="grid gap-4 lg:grid-cols-3">
              <BackgroundSettings
                api={api ?? undefined}
                value={{ ...defaultBackground, ...appearance.background }}
                onChange={(patch) => updateAppearance({ background: { ...defaultBackground, ...appearanceRef.current.background, ...patch } })}
              />
              <Card>
                <CardHeader>
                  <CardTitle>Countdown</CardTitle>
                  <CardDescription>Primary timer typography and color.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <TextSize label="Timer size" value={appearance.timerSize} onChange={(timerSize) => updateAppearance({ timerSize })} />
                  <Field label="Timer color">
                    <Input type="color" value={toHexColor(appearance.timerColor)} onChange={(event) => updateAppearance({ timerColor: event.target.value })} />
                  </Field>
                  <Field label="Timer font">
                    <Select value={normalizeFontValue(appearance.timerFont)} onValueChange={(value) => updateAppearance({ timerFont: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {fontOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Title & Notes</CardTitle>
                  <CardDescription>Size, color and font.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <TextSize label="Title size" value={appearance.titleSize} onChange={(titleSize) => updateAppearance({ titleSize })} />
                  <Field label="Title color">
                    <Input type="color" value={toHexColor(appearance.titleColor)} onChange={(event) => updateAppearance({ titleColor: event.target.value })} />
                  </Field>
                  <Field label="Title font">
                    <Select value={normalizeFontValue(appearance.titleFont)} onValueChange={(value) => updateAppearance({ titleFont: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {fontOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Separator />
                  <TextSize label="Notes size" value={appearance.notesSize} onChange={(notesSize) => updateAppearance({ notesSize })} />
                  <Field label="Notes color">
                    <Input type="color" value={toHexColor(appearance.notesColor)} onChange={(event) => updateAppearance({ notesColor: event.target.value })} />
                  </Field>
                  <Field label="Notes font">
                    <Select value={normalizeFontValue(appearance.notesFont)} onValueChange={(value) => updateAppearance({ notesFont: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {fontOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Clock & Bar</CardTitle>
                  <CardDescription>Independent clock size and progress styling.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <TextSize label="Clock size" value={appearance.clockSize} onChange={(clockSize) => updateAppearance({ clockSize })} />
                  <Field label="Clock color">
                    <Input type="color" value={toHexColor(appearance.clockColor)} onChange={(event) => updateAppearance({ clockColor: event.target.value })} />
                  </Field>
                  <Separator />
                  <TextSize label="Bar height" value={appearance.barHeight} onChange={(barHeight) => updateAppearance({ barHeight })} allowAuto={false} />
                  <Field label="Bar color">
                    <Input type="color" value={toHexColor(appearance.barColor)} onChange={(event) => updateAppearance({ barColor: event.target.value })} />
                  </Field>
                  <Separator />
                  <VisibilityRow
                    label="Focus mode"
                    icon={<Eye className="size-4" />}
                    checked={config.settings.focusMode?.enabled ?? false}
                    onCheckedChange={(checked) => updateFocusMode({ enabled: checked })}
                  />
                  <Field label="Focus target">
                    <Select
                      value={config.settings.focusMode?.focusedItem || "timer"}
                      onValueChange={(value) =>
                        updateFocusMode({ focusedItem: value as NonNullable<AppConfig["settings"]["focusMode"]>["focusedItem"] })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="timer">Timer</SelectItem>
                        <SelectItem value="title">Title</SelectItem>
                        <SelectItem value="notes">Notes</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Button className="mt-2" variant="outline" onClick={resetAppearance}>
                    <ArrowClockwise />
                    Reset
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="countdown">
            <EventCountdown
              api={eventApi}
              media={api ?? undefined}
              saved={config.settings.eventCountdown}
              view={eventView}
              status={eventStatus}
              mainDisplayId={projectorStatus.active ? projectorStatus.displayId : undefined}
              isRemote={Boolean(api?.isRemote)}
              viewerUrl={linkBase ? `${linkBase}/countdown` : ""}
              fonts={fontOptions}
              onCopy={copyText}
            />
          </TabsContent>

          <TabsContent value="connect">
            <div className="grid gap-4 lg:grid-cols-2">
              <ConnectLinks
                baseUrl={linkBase}
                isPublic={Boolean(config.tunnelUrl)}
                network={network}
                pin={config.settings.securityPin}
                preferred={config.settings.networkAddress || ""}
                onPrefer={(networkAddress) => changeSettings({ networkAddress }, "Network")}
                onCopy={copyText}
                onOpen={(url) => (api?.openExternal ? api.openExternal(url) : window.open(url, "_blank", "noopener"))}
              />

              <Card>
                <CardHeader>
                  <CardTitle>Access</CardTitle>
                  <CardDescription>Who can get in from another device.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="grid gap-2 rounded-lg border bg-muted/25 p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium">Remote PIN</div>
                        <div className="font-mono text-3xl font-semibold tracking-widest">
                          {config.settings.securityPin || "----"}
                        </div>
                      </div>
                      <Button variant="outline" onClick={async () => {
                        if (!window.confirm("Generate a new PIN and disconnect remote devices?")) return
                        const pin = await api?.refreshPin?.()
                        if (typeof pin === "string") notify("success", `New PIN: ${pin}`, "pin")
                      }}>
                        <ArrowClockwise />
                        Refresh
                      </Button>
                    </div>
                    <VisibilityRow
                      label="Require PIN for controllers"
                      icon={<DeviceMobile className="size-4" />}
                      checked={config.settings.requirePinController !== false}
                      onCheckedChange={(checked) => changeSettings({ requirePinController: checked }, "PIN setting")}
                    />
                    <VisibilityRow
                      label="Require PIN for projectors"
                      icon={<Broadcast className="size-4" />}
                      checked={config.settings.requirePinProjector !== false}
                      onCheckedChange={(checked) => changeSettings({ requirePinProjector: checked }, "PIN setting")}
                    />
                    <Field label="Stay signed in after entering the PIN">
                      <Select
                        value={String(config.settings.loginHours ?? 24)}
                        onValueChange={(value) => changeSettings({ loginHours: Number(value) }, "Login time")}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 hour</SelectItem>
                          <SelectItem value="8">8 hours</SelectItem>
                          <SelectItem value="24">1 day</SelectItem>
                          <SelectItem value="168">7 days</SelectItem>
                          <SelectItem value="720">30 days</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        if (!window.confirm("Sign out every remote device?")) return
                        await api?.signOutAll?.()
                        notify("success", "All devices signed out", "signout")
                      }}
                    >
                      Sign out all devices
                    </Button>
                  </div>
                  <div className="grid gap-2 rounded-lg border bg-muted/25 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">Public tunnel</div>
                        <div className="text-xs text-muted-foreground">{config.tunnelUrl || "Not active"}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          onClick={async () => {
                            const url = await api?.startTunnel?.()
                            if (!url) return notify("error", "The public tunnel did not start.", "tunnel")
                            setConfig((current) => ({ ...current, tunnelUrl: url }))
                            notify("success", "Public tunnel is on", "tunnel")
                          }}
                        >
                          <GlobeHemisphereWest />
                          Go Global
                        </Button>
                        <Button
                          variant="outline"
                          disabled={!config.tunnelUrl}
                          onClick={async () => {
                            await api?.stopTunnel?.()
                            setConfig((current) => ({ ...current, tunnelUrl: null }))
                            notify("success", "Public tunnel is off", "tunnel")
                          }}
                        >
                          Stop
                        </Button>
                      </div>
                    </div>
                    {config.tunnelUrl && (
                      <Button variant="secondary" onClick={() => copyText(config.tunnelUrl || "", "Tunnel URL")}>
                        <Copy />
                        Copy Tunnel URL
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Projector and NDI</CardTitle>
                  <CardDescription>The projector window on this computer.</CardDescription>
                  <CardAction>
                    <Badge variant={projectorStatus.active ? "default" : "secondary"}>
                      {projectorStatus.active ? "Online" : "Offline"}
                    </Badge>
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <Field label="Display">
                    <Select
                      value={String(selectedProjectorDisplayId ?? 0)}
                      onValueChange={(value) => api?.controlProjector?.("setDisplay", { displayId: Number(value) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {projectorDisplays.map((display, index) => (
                          <SelectItem key={display.id} value={String(display.id)}>
                            {displayOptionLabel(display, index, projectorStatus.displayId)}
                          </SelectItem>
                        ))}
                        {projectorDisplays.length === 0 && <SelectItem value="0">Default display</SelectItem>}
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() =>
                        projectorStatus.active
                          ? api?.controlProjector?.("close")
                          : api?.controlProjector?.("open", { displayId: selectedProjectorDisplayId })
                      }
                    >
                      <Power />
                      {projectorStatus.active ? "Close" : "Open"}
                    </Button>
                    <Button variant="outline" disabled={!projectorStatus.active} onClick={() => api?.controlProjector?.("fullscreen")}>
                      Fullscreen
                    </Button>
                    <Button variant="outline" disabled={!projectorStatus.active} onClick={() => api?.controlProjector?.("reload")}>
                      Reload
                    </Button>
                    <Button variant="outline" disabled={!projectorStatus.active} onClick={() => api?.controlProjector?.("focus")}>
                      Bring to front
                    </Button>
                  </div>
                  <Separator />
                  <VisibilityRow
                    label="NDI® output"
                    icon={<Broadcast className="size-4" />}
                    checked={Boolean(config.settings.ndiEnabled)}
                    onCheckedChange={(checked) => changeSettings({ ndiEnabled: checked }, "NDI output")}
                  />
                  <p className="text-xs text-muted-foreground">
                    {ndiStatus?.error
                      ? `NDI failed: ${ndiStatus.error}`
                      : ndiStatus?.sending
                        ? `Sending as "${ndiStatus.sourceName}" at 1080p30. Receivers connected: ${ndiStatus.receivers}.`
                        : "Sends the projector picture (no audio) over your local network."}{" "}
                    NDI® is a registered trademark of Vizrt NDI AB.{" "}
                    <a className="underline" href="https://ndi.video" target="_blank" rel="noreferrer">
                      ndi.video
                    </a>
                  </p>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Remote Devices</CardTitle>
                  <CardDescription>Monitor connected phones, tablets, browsers, and projector clients.</CardDescription>
                  <CardAction>
                    <Badge variant="secondary">{devices.length} Active</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-72 pr-3">
                    <div className="grid gap-2">
                      {devices.length === 0 ? (
                        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                          No remote devices connected.
                        </div>
                      ) : (
                        devices.map((device) => {
                          const isBlocked = config.settings.blockedDevices?.includes(device.deviceId)
                          return (
                            <div key={`${device.id}-${device.deviceId}`} className="flex items-center gap-3 rounded-lg border bg-background/40 p-3">
                              <DeviceMobile className="size-5 text-muted-foreground" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-medium">
                                  {deviceName(device.userAgent)} {isBlocked ? "(Blocked)" : ""}
                                </div>
                                <div className="truncate text-xs text-muted-foreground">
                                  {(device.ip || "").replace("::ffff:", "")} · {device.deviceId}
                                </div>
                              </div>
                              {isBlocked ? (
                                <Button size="sm" variant="outline" onClick={() => confirmSave("Device access", api?.unblockDevice?.(device.deviceId))}>
                                  Unblock
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    window.confirm("Block this remote device?") &&
                                    confirmSave("Device access", api?.blockDevice?.(device.id, device.deviceId))
                                  }
                                >
                                  <Prohibit />
                                  Block
                                </Button>
                              )}
                            </div>
                          )
                        })
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="settings">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Production Settings</CardTitle>
                  <CardDescription>Operational preferences shared with connected clients.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                <VisibilityRow
                  label="Auto-advance playlist"
                  icon={<ArrowsClockwise className="size-4" />}
                  checked={config.settings.autoAdvance}
                  onCheckedChange={(checked) => changeSettings({ autoAdvance: checked })}
                />
                <VisibilityRow
                  label="TTS announcements"
                  icon={<BellRinging className="size-4" />}
                  checked={config.settings.ttsEnabled}
                  onCheckedChange={(checked) => changeSettings({ ttsEnabled: checked })}
                />
                <VisibilityRow
                  label="Read playlist titles"
                  icon={<Broadcast className="size-4" />}
                  checked={config.settings.readPlaylistTitle}
                  onCheckedChange={(checked) => changeSettings({ readPlaylistTitle: checked })}
                />
                <Field label="Start delay for quick timers">
                  <DelayPicker
                    value={config.settings.startDelaySec ?? 0}
                    onChange={(startDelaySec) => changeSettings({ startDelaySec })}
                  />
                </Field>
                <AlarmSettings
                  api={api ?? undefined}
                  sound={config.settings.alarmSound}
                  alarm={{ ...defaultAlarm, ...config.settings.alarm }}
                  onSound={(alarmSound) => changeSettings({ alarmSound }, "Alarm")}
                  onChange={(patch) => changeSettings({ alarm: { ...defaultAlarm, ...config.settings.alarm, ...patch } }, "Alarm")}
                />
                <Field label="Milestones">
                  <CommitInput
                    value={(config.settings.milestones || []).map(formatMilestone).join(", ")}
                    onCommit={(text) => changeSettings({ milestones: parseMilestones(text) })}
                    placeholder="1h, 10m, 5m, 60s, 30s"
                  />
                </Field>
                <Button variant={muted ? "outline" : "secondary"} onClick={() => setMuted((current) => !current)}>
                  {muted ? <SpeakerSlash /> : <SpeakerHigh />}
                  {muted ? "This device is muted" : "Sound on this device"}
                </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>What is on screen</CardTitle>
                  <CardDescription>What the projector shows, and its warnings.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="grid gap-2">
                    <VisibilityRow
                      label="Timer"
                      icon={visibility.showTimer ? <Eye className="size-4" /> : <EyeSlash className="size-4" />}
                      checked={visibility.showTimer}
                      onCheckedChange={(checked) => saveVisibility({ ...visibility, showTimer: checked })}
                    />
                    <VisibilityRow
                      label="Clock"
                      icon={<Clock className="size-4" />}
                      checked={visibility.showClock}
                      onCheckedChange={(checked) => saveVisibility({ ...visibility, showClock: checked })}
                    />
                    <VisibilityRow
                      label="Title"
                      icon={<Timer className="size-4" />}
                      checked={visibility.showTitle}
                      onCheckedChange={(checked) => saveVisibility({ ...visibility, showTitle: checked })}
                    />
                    <VisibilityRow
                      label="Notes"
                      icon={<BellRinging className="size-4" />}
                      checked={visibility.showNotes}
                      onCheckedChange={(checked) => saveVisibility({ ...visibility, showNotes: checked })}
                    />
                    <VisibilityRow
                      label="Progress bar"
                      icon={<SlidersHorizontal className="size-4" />}
                      checked={visibility.showBar}
                      onCheckedChange={(checked) => saveVisibility({ ...visibility, showBar: checked })}
                    />
                  </div>
                  <Separator />
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Yellow warning seconds">
                      <CommitInput
                        inputMode="numeric"
                        value={String(Math.floor((config.settings.wrapUp.yellowMs || 60000) / 1000))}
                        onCommit={(text) =>
                          changeSettings({
                            wrapUp: { ...config.settings.wrapUp, yellowMs: Math.max(0, parseNumber(text)) * 1000 },
                          })
                        }
                      />
                    </Field>
                    <Field label="Red warning seconds">
                      <CommitInput
                        inputMode="numeric"
                        value={String(Math.floor((config.settings.wrapUp.redMs || 30000) / 1000))}
                        onCommit={(text) =>
                          changeSettings({
                            wrapUp: { ...config.settings.wrapUp, redMs: Math.max(0, parseNumber(text)) * 1000 },
                          })
                        }
                      />
                    </Field>
                  </div>
                  <div className="grid gap-2">
                    <VisibilityRow
                      label="Flash on red"
                      icon={<Lightning className="size-4" />}
                      checked={config.settings.wrapUp.flashOnRed}
                      onCheckedChange={(checked) => changeSettings({ wrapUp: { ...config.settings.wrapUp, flashOnRed: checked } })}
                    />
                    <VisibilityRow
                      label="Flash in overtime"
                      icon={<Lightning className="size-4" />}
                      checked={config.settings.wrapUp.flashOnOvertime}
                      onCheckedChange={(checked) => changeSettings({ wrapUp: { ...config.settings.wrapUp, flashOnOvertime: checked } })}
                    />
                    <VisibilityRow
                      label="Sound warnings"
                      icon={<BellRinging className="size-4" />}
                      checked={config.settings.wrapUp.soundOnYellow || config.settings.wrapUp.soundOnRed}
                      onCheckedChange={(checked) =>
                        changeSettings({
                          wrapUp: { ...config.settings.wrapUp, soundOnYellow: checked, soundOnRed: checked },
                        })
                      }
                    />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Notifications</CardTitle>
                  <CardDescription>Where confirmations and errors appear on this device.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <Field label="Position">
                    <Select
                      value={notificationPrefs.position}
                      onValueChange={(value) => {
                        setToastPrefs({ position: value as ToastPosition })
                        notify("success", "Notifications appear here", "prefs")
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="top-left">Top left</SelectItem>
                        <SelectItem value="top">Top center</SelectItem>
                        <SelectItem value="top-right">Top right</SelectItem>
                        <SelectItem value="bottom-left">Bottom left</SelectItem>
                        <SelectItem value="bottom">Bottom center</SelectItem>
                        <SelectItem value="bottom-right">Bottom right</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Size">
                    <Select
                      value={notificationPrefs.size}
                      onValueChange={(value) => {
                        setToastPrefs({ size: value as ToastSize })
                        notify("success", "This is the new size", "prefs")
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="large">Large</SelectItem>
                        <SelectItem value="extra-large">Extra large</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </CardContent>
              </Card>
              <UpdateCard />
            </div>
          </TabsContent>
        </Tabs>
        <Dialog open={authRequired} onOpenChange={(open) => setAuthRequired(open)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Unlock Remote Control</DialogTitle>
              <DialogDescription>Enter the production PIN shown on the host controller.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <Input
                value={pinDraft}
                inputMode="numeric"
                maxLength={4}
                className="h-16 text-center font-mono text-3xl tracking-[0.4em]"
                placeholder="0000"
                onChange={(event) => setPinDraft(event.target.value.replace(/\D/g, "").slice(0, 4))}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && pinDraft.length === 4) api?.register?.(pinDraft)
                }}
              />
              {authError && <div className="text-sm text-destructive">{authError}</div>}
            </div>
            <DialogFooter>
              <Button disabled={pinDraft.length !== 4} onClick={() => api?.register?.(pinDraft)}>
                Unlock
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <Toaster />
    </main>
  )
}
