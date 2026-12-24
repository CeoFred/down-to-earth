"use client"

import { useEffect, useRef, useState } from "react"
import { Broadcast, Copy, Play, Plus, Power, Stop, Trash } from "@phosphor-icons/react"

import { BackgroundSettings, defaultBackground } from "@/components/background-settings"
import { CommitInput } from "@/components/commit-input"
import { MediaPicker } from "@/components/media-picker"
import { TextSize } from "@/components/text-size"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  formatRemaining,
  newEventItem,
  toTarget,
  type AtZero,
  type EventApi,
  type EventItem,
  type EventLook,
  type EventSaved,
  type EventStatus,
  type EventView,
} from "@/lib/event-countdown"
import type { MediaApi } from "@/lib/media"
import { confirmSave, notify } from "@/lib/notify"

type Props = {
  api: EventApi | undefined
  media: MediaApi | undefined
  saved: EventSaved | undefined
  view: EventView | null
  status: EventStatus | null
  mainDisplayId: number | undefined
  isRemote: boolean
  viewerUrl: string
  fonts: { value: string; label: string }[]
  onCopy: (value: string, label: string) => void
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return (
    <Field label={label}>
      <Input type="color" aria-label={label} className="h-9 w-16 p-1" value={value} onChange={(event) => onChange(event.target.value)} />
    </Field>
  )
}

function FontField({
  label,
  value,
  fonts,
  onChange,
}: {
  label: string
  value: string | undefined
  fonts: Props["fonts"]
  onChange: (font: string) => void
}) {
  return (
    <Field label={label}>
      <Select value={value || "Outfit"} onValueChange={onChange}>
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {fonts.map((font) => (
            <SelectItem key={font.value} value={font.value}>
              {font.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

const KINDS = [
  ["none", "Keep 00:00"],
  ["text", "Text"],
  ["image", "Picture"],
  ["video", "Video"],
] as const

const AFTER = [
  ["black", "Black screen"],
  ["text", "A text"],
  ["frame", "Its last frame"],
] as const

function Choices<T extends string>({ options, value, onChange }: { options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([option, label]) => (
        <Button key={option} size="sm" variant={value === option ? "default" : "outline"} onClick={() => onChange(option)}>
          {label}
        </Button>
      ))}
    </div>
  )
}

function AtZeroSettings({ value, media, onChange }: { value: AtZero; media: MediaApi | undefined; onChange: (patch: Partial<AtZero>) => void }) {
  const type = value.type || "none"
  const loop = value.loop ?? true
  const after = value.after || "black"
  const words = (label: string) => (
    <Field label={label}>
      <CommitInput aria-label={label} placeholder="Happy New Year!" value={value.text || ""} onCommit={(text) => onChange({ text })} />
    </Field>
  )

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle>At zero</CardTitle>
        <CardDescription>What takes over when the time arrives.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-3">
          {/* A new kind of file needs a new choice. */}
          <Choices options={KINDS} value={type} onChange={(next) => next !== type && onChange({ type: next, file: "" })} />
          {(type === "image" || type === "video") && (
            <MediaPicker key={type} api={media} kind={type} value={value.file || ""} onChange={(file) => onChange({ file })} />
          )}
          {type === "text" && words("Text")}
          {type === "image" && words("Text over the picture (optional)")}
        </div>
        {type === "video" && (
          <div className="grid content-start gap-3">
            <label className="flex items-center justify-between rounded-lg border bg-background/40 px-3 py-2 text-sm">
              Play again and again
              <Switch checked={loop} onCheckedChange={(next) => onChange({ loop: next })} />
            </label>
            {!loop && (
              <Field label="After it finishes">
                <Choices options={AFTER} value={after} onChange={(next) => onChange({ after: next })} />
              </Field>
            )}
            {!loop && after === "text" && words("Text")}
            <p className="text-xs text-muted-foreground">Sound plays from the countdown screen&apos;s computer. NDI carries no sound.</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function EventCountdown({ api, media, saved, view, status, mainDisplayId, isRemote, viewerUrl, fonts, onCopy }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [displayChoice, setDisplayChoice] = useState<number | null>(null)
  // Edits show at once; the host hears at most every 100ms while a slider moves.
  const [pending, setPending] = useState<EventItem[] | null>(null)
  const latest = useRef<EventItem[] | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const items = pending ?? saved?.items ?? []
  const liveId = saved?.liveId ?? null
  const item = items.find((candidate) => candidate.id === selectedId) ?? items.find((candidate) => candidate.id === liveId) ?? items[0]
  const look = item?.look || {}
  // For edits that finish later, such as an upload, so they build on what is current.
  const current = useRef(items)
  useEffect(() => {
    current.current = items
  })

  const send = () => {
    timer.current = null
    const sent = latest.current
    if (!sent) return
    const request = Promise.resolve(api?.save({ items: sent }))
    confirmSave("Countdown", request)
    // Then show what the host has, which drops anything it refused.
    void request.finally(() => {
      if (latest.current !== sent) return
      latest.current = null
      setPending(null)
    })
  }

  const saveItems = (next: EventItem[]) => {
    latest.current = next
    setPending(next)
    timer.current ??= setTimeout(send, 100)
  }

  const change = (patch: Partial<EventItem>) => {
    if (!item) return
    saveItems((latest.current ?? current.current).map((candidate) => (candidate.id === item.id ? { ...candidate, ...patch } : candidate)))
  }

  const newest = () => (latest.current ?? current.current).find((candidate) => candidate.id === item?.id)

  const changeLook = (patch: Partial<EventLook>) => {
    change({ look: { ...newest()?.look, ...patch } })
  }

  const changeAtZero = (patch: Partial<AtZero>) => change({ atZero: { ...newest()?.atZero, ...patch } })

  const add = () => {
    const next = newEventItem()
    setSelectedId(next.id)
    saveItems([...items, next])
  }

  const remove = () => {
    if (!item || !window.confirm(`Delete "${item.name}"?`)) return
    setSelectedId(null)
    saveItems(items.filter((candidate) => candidate.id !== item.id))
  }

  const setLive = (id: string | null) => confirmSave(id ? "Live countdown" : "Countdown off air", api?.save({ liveId: id }))

  const control = async (command: Parameters<EventApi["control"]>[0]) => {
    const reply = (await api?.control(command)) as { ok?: boolean; error?: string } | undefined
    if (!reply?.ok) notify("error", reply?.error || "That did not work. Please try again.", "event-output")
  }

  const displays = status?.window.displays ?? []
  const free = displays.filter((display) => display.id !== mainDisplayId)
  const displayId = status?.window.displayId ?? displayChoice ?? saved?.displayId ?? free[0]?.id
  const phase = item && view?.id === item.id ? view.phase : "idle"

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle>Saved countdowns</CardTitle>
          <CardDescription>One is live at a time.</CardDescription>
          <CardAction>
            <Button size="sm" onClick={add}>
              <Plus />
              Add
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="grid content-start gap-2">
          {items.length === 0 && <p className="text-sm text-muted-foreground">Add a countdown to a date, such as Christmas or New Year.</p>}
          {items.map((candidate) => (
            <Button
              key={candidate.id}
              variant={candidate.id === item?.id ? "secondary" : "ghost"}
              className="h-auto justify-between gap-2 py-2"
              onClick={() => setSelectedId(candidate.id)}
            >
              <span className="min-w-0 truncate">{candidate.name}</span>
              {candidate.id === liveId && <Badge>Live</Badge>}
            </Button>
          ))}
        </CardContent>
      </Card>

      {item && (
        <Card key={item.id} className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{item.name}</CardTitle>
            <CardDescription>
              {phase === "counting" && view ? `On air: ${formatRemaining(view.remainingMs)} left.` : phase === "finished" ? "On air: the time has arrived." : "Not on air."}
            </CardDescription>
            <CardAction className="flex gap-2">
              {item.id === liveId ? (
                <Button variant="outline" onClick={() => setLive(null)}>
                  <Stop />
                  Stop
                </Button>
              ) : (
                <Button disabled={Boolean(pending)} onClick={() => setLive(item.id)}>
                  <Play />
                  Go live
                </Button>
              )}
              <Button variant="ghost" size="icon" title="Delete this countdown" onClick={remove}>
                <Trash />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <Field label="Name (only you see this)">
              <CommitInput aria-label="Name" value={item.name} onCommit={(name) => change({ name })} />
            </Field>
            <Field label={isRemote ? "Date and time on the host computer" : "Date and time"}>
              <CommitInput
                type="datetime-local"
                aria-label="Date and time"
                // Another device may be in another time zone, so only the host can judge there.
                min={isRemote ? undefined : toTarget(new Date())}
                value={item.target}
                onCommit={(target) => change({ target })}
              />
            </Field>
            <Field label="Words">
              <CommitInput aria-label="Words" placeholder="until Christmas" value={item.label || ""} onCommit={(label) => change({ label })} />
            </Field>
            <Field label="Where the words go">
              <div className="flex gap-2">
                {(["above", "below"] as const).map((position) => (
                  <Button
                    key={position}
                    size="sm"
                    variant={(item.labelPosition || "above") === position ? "default" : "outline"}
                    onClick={() => change({ labelPosition: position })}
                  >
                    {position === "above" ? "Above the numbers" : "Below the numbers"}
                  </Button>
                ))}
              </div>
            </Field>
          </CardContent>
        </Card>
      )}

      {item && (
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Text</CardTitle>
            <CardDescription>For this countdown only.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <div className="grid content-start gap-3">
              <TextSize label="Number size" value={look.numberSize ?? 50} onChange={(numberSize) => changeLook({ numberSize })} />
              <FontField label="Number font" fonts={fonts} value={look.numberFont} onChange={(numberFont) => changeLook({ numberFont })} />
              <ColorField label="Number color" value={look.numberColor || "#ffffff"} onChange={(numberColor) => changeLook({ numberColor })} />
            </div>
            <div className="grid content-start gap-3">
              <TextSize label="Words size" value={look.labelSize ?? 50} onChange={(labelSize) => changeLook({ labelSize })} />
              <FontField label="Words font" fonts={fonts} value={look.labelFont} onChange={(labelFont) => changeLook({ labelFont })} />
              <ColorField label="Words color" value={look.labelColor || "#ffffff"} onChange={(labelColor) => changeLook({ labelColor })} />
            </div>
          </CardContent>
        </Card>
      )}

      {item && (
        <BackgroundSettings
          key={item.id}
          api={media}
          value={{ ...defaultBackground, ...look.background }}
          onChange={(patch) => changeLook({ background: { ...defaultBackground, ...newest()?.look?.background, ...patch } })}
        />
      )}

      {item && <AtZeroSettings key={`at-zero-${item.id}`} value={item.atZero || {}} media={media} onChange={changeAtZero} />}

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Countdown screen</CardTitle>
          <CardDescription>Separate from the main projector. The two cannot share a display.</CardDescription>
          <CardAction>
            <Badge variant={status?.window.active ? "default" : "secondary"}>{status?.window.active ? "Open" : "Closed"}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="grid content-start gap-3">
            <Field label="Display">
              <Select
                value={displayId === undefined ? "" : String(displayId)}
                onValueChange={(value) => {
                  setDisplayChoice(Number(value))
                  if (status?.window.active) void control({ action: "open", displayId: Number(value) })
                }}
              >
                <SelectTrigger aria-label="Countdown display">
                  <SelectValue placeholder="No free display" />
                </SelectTrigger>
                <SelectContent>
                  {displays.map((display) => (
                    <SelectItem key={display.id} value={String(display.id)} disabled={display.id === mainDisplayId}>
                      {display.label} - {display.bounds.width}x{display.bounds.height}
                      {display.id === mainDisplayId ? " - Main projector" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {!status?.window.active && free.length === 0 && (
              <p className="text-xs text-muted-foreground">The main projector has the only display. Move it or close it on the Connect tab.</p>
            )}
            <div className="flex gap-2">
              <Button
                disabled={!status?.window.active && (displayId === undefined || displayId === mainDisplayId)}
                onClick={() => control(status?.window.active ? { action: "close" } : { action: "open", displayId })}
              >
                <Power />
                {status?.window.active ? "Close" : "Open"}
              </Button>
              <Button variant="outline" disabled={!status?.window.active} onClick={() => control({ action: "fullscreen" })}>
                Fullscreen
              </Button>
            </div>
          </div>
          <div className="grid content-start gap-3">
            <label className="flex items-center justify-between rounded-lg border bg-background/40 px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <Broadcast className="size-4" />
                NDI® output
              </span>
              <Switch checked={Boolean(saved?.ndiEnabled)} onCheckedChange={(enabled) => control({ action: "ndi", enabled })} />
            </label>
            <p className="text-xs text-muted-foreground">
              {status?.ndi.error
                ? `NDI failed: ${status.ndi.error}`
                : status?.ndi.sending
                  ? `Sending as "${status.ndi.sourceName}" at 1080p30. Receivers connected: ${status.ndi.receivers}.`
                  : "Sends this countdown, without sound, as its own NDI source."}
            </p>
            {viewerUrl && (
              <Button variant="secondary" onClick={() => onCopy(viewerUrl, "Countdown link")}>
                <Copy />
                Copy viewer link
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
