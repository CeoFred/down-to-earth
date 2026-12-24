"use client"

import { useEffect, useRef, useState } from "react"
import {
  ArrowCounterClockwise,
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUp,
  Copy,
  DotsSixVertical,
  Eraser,
  Pause,
  Play,
  Plus,
  Trash,
} from "@phosphor-icons/react"

import { CommitInput } from "@/components/commit-input"
import { DelayPicker } from "@/components/delay-picker"
import { DurationInput } from "@/components/duration-input"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { describeDuration, formatTime, joinDuration, parseQuickAdd, splitDuration } from "@/lib/duration"
import { confirmSave, notify } from "@/lib/notify"

export type PlaylistItem = {
  id?: string
  title: string
  notes?: string
  delaySec?: number
  hours?: number
  minutes: number
  seconds: number
  yellowSec?: number
  redSec?: number
}

type Props = {
  items: PlaylistItem[]
  activeIndex: number
  isRunning: boolean
  isPaused: boolean
  isStarting: boolean
  remainingMs: number
  totalMs: number
  isOvertime: boolean
  overtimeMs: number
  autoAdvance: boolean
  transitionSec: number
  defaultYellowSec: number
  defaultRedSec: number
  onSave: (items: PlaylistItem[]) => unknown
  onRun: (item: PlaylistItem, index: number) => void
  onPauseResume: () => void
  onRename: (title: string) => void
}

// Pages opened over plain HTTP have no crypto.randomUUID.
const newId = () => `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

function move<T>(list: T[], from: number, to: number) {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

// "Ends about" needs to move on even while nothing is running.
function useNow(intervalMs: number) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const timer = setInterval(tick, intervalMs)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [intervalMs])
  return now
}

export function Playlist(props: Props) {
  const { items, activeIndex, isRunning, isPaused, isStarting, onSave, onRun } = props
  const [entry, setEntry] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const itemsRef = useRef(items)
  const now = useNow(15000)

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  const isLive = isRunning || isPaused
  const activeId = items[activeIndex]?.id
  const nextItem = items[activeIndex + 1]

  const lengthOf = (item: PlaylistItem) => Math.max(0, joinDuration(item))
  const delayOf = (item: PlaylistItem) => item.delaySec ?? 0
  const totalSeconds = items.reduce((sum, item) => sum + lengthOf(item), 0)
  const upcoming = items.slice(isLive && activeIndex >= 0 ? activeIndex + 1 : 0)
  const secondsLeft =
    upcoming.reduce((sum, item) => sum + lengthOf(item) + delayOf(item), 0) +
    (props.autoAdvance ? upcoming.length * props.transitionSec : 0) +
    (isLive && activeIndex >= 0 ? props.remainingMs / 1000 : 0)
  const endsAt =
    now === null ? "" : new Date(now + secondsLeft * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })

  // Saves a change and offers to take it back.
  const saveWithUndo = async (next: PlaylistItem[], message: string, undo: () => PlaylistItem[]) => {
    try {
      const reply = (await onSave(next)) as { ok?: boolean; error?: string } | undefined
      if (!reply?.ok) return notify("error", `Playlist not saved. ${reply?.error || "Please try again."}`, "undo")
      notify("success", message, "undo", { label: "Undo", run: () => confirmSave("Playlist", onSave(undo())) })
    } catch (error) {
      notify("error", `Playlist not saved. ${(error as Error).message}`, "undo")
    }
  }

  const save = (next: PlaylistItem[]) => confirmSave("Playlist", onSave(next))

  const update = (index: number, patch: Partial<PlaylistItem>) => {
    save(items.map((item, at) => (at === index ? { ...item, ...patch } : item)))
    if (index === activeIndex && patch.title !== undefined) props.onRename(patch.title)
  }

  const addEntries = (text: string) => {
    const added = parseQuickAdd(text).map(({ title, seconds }) => ({ id: newId(), title, notes: "", ...splitDuration(seconds) }))
    if (!added.length) return
    save([...items, ...added])
    setEntry("")
  }

  const duplicate = (index: number) => {
    const copy = { ...items[index], id: newId() }
    void saveWithUndo(
      [...items.slice(0, index + 1), copy, ...items.slice(index + 1)],
      `Duplicated "${copy.title}"`,
      () => itemsRef.current.filter((item) => item.id !== copy.id),
    )
  }

  const remove = (index: number) => {
    const removed = items[index]
    void saveWithUndo(
      items.filter((_, at) => at !== index),
      `Deleted "${removed.title}"`,
      // Put it back where it was, keeping anything changed since.
      () => [...itemsRef.current.slice(0, index), removed, ...itemsRef.current.slice(index)],
    )
  }

  const clear = () => {
    const removed = items
    void saveWithUndo([], "Playlist cleared", () => [...removed, ...itemsRef.current])
  }

  const startShow = () => {
    if (isLive && !window.confirm("Stop the current timer and start the show from the first item?")) return
    onRun(items[0], 0)
  }

  const dragTarget = (clientY: number) => {
    const at = rows.current.slice(0, items.length).findIndex((row) => row && clientY < row.getBoundingClientRect().bottom)
    return at === -1 ? items.length - 1 : at
  }

  const finishDrag = () => {
    if (drag && drag.from !== drag.to) save(move(items, drag.from, drag.to))
    setDrag(null)
  }

  return (
    <Card className="overflow-visible">
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button className="h-12 px-6 text-base" disabled={!items.length} onClick={startShow}>
            <Play weight="fill" />
            Start show
          </Button>
          <div className="text-sm text-muted-foreground">
            {items.length} {items.length === 1 ? "item" : "items"} · {describeDuration(totalSeconds)}
            {items.length > 0 && endsAt && ` · ends about ${endsAt}`}
          </div>
        </div>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            addEntries(entry)
          }}
        >
          <Input
            aria-label="Add to playlist"
            className="h-11"
            placeholder="Add an item: Worship 20m"
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
            onPaste={(event) => {
              const text = event.clipboardData.getData("text")
              // Several lines become several items at once.
              if (!text.trim().includes("\n")) return
              event.preventDefault()
              addEntries(text)
            }}
          />
          <Button type="submit" variant="secondary" className="h-11" disabled={!entry.trim()}>
            <Plus />
            Add
          </Button>
        </form>

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            Type a name and a time, then press Enter. You can also paste a whole list, one item per line.
          </div>
        ) : (
          <ol className="grid gap-2">
            {items.map((item, index) => {
              const dropHere = drag && drag.to === index && drag.from !== index
              const active = item.id === activeId
              const open = item.id === openId
              const progress = props.totalMs ? Math.min(100, (1 - props.remainingMs / props.totalMs) * 100) : 0
              return (
                <li
                  key={item.id ?? index}
                  ref={(row) => {
                    rows.current[index] = row
                  }}
                  className={`overflow-hidden rounded-lg border ${active ? "border-primary bg-primary/10" : "bg-background/40"} ${dropHere ? "ring-2 ring-primary" : ""} ${drag?.from === index ? "opacity-60" : ""}`}
                >
                  <div className="flex items-center gap-1 p-2 sm:gap-2">
                    <button
                      type="button"
                      className="cursor-grab touch-none p-1 text-muted-foreground active:cursor-grabbing"
                      aria-label={`Move ${item.title}. Drag, or use the up and down arrows.`}
                      onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture(event.pointerId)
                        setDrag({ from: index, to: index })
                      }}
                      onPointerMove={(event) => {
                        if (drag) setDrag({ ...drag, to: dragTarget(event.clientY) })
                      }}
                      onPointerUp={finishDrag}
                      onPointerCancel={() => setDrag(null)}
                      onKeyDown={(event) => {
                        const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
                        if (!step || !items[index + step]) return
                        event.preventDefault()
                        save(move(items, index, index + step))
                      }}
                    >
                      <DotsSixVertical className="size-5" />
                    </button>
                    <span className="w-5 shrink-0 text-right sm:w-6 text-sm text-muted-foreground tabular-nums">{index + 1}</span>
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : (item.id ?? null))}
                    >
                      <span className="truncate font-medium">{item.title || "Untitled"}</span>
                      {open ? <CaretUp className="hidden shrink-0 text-muted-foreground sm:block" /> : <CaretDown className="hidden shrink-0 text-muted-foreground sm:block" />}
                      {active && (
                        <span className="shrink-0 text-xs text-primary max-sm:sr-only">
                          ● {isStarting ? "starting" : isPaused ? "paused" : "running"}
                        </span>
                      )}
                    </button>
                    <span className="shrink-0 text-sm tabular-nums">
                      {active && !isStarting
                        ? props.isOvertime
                          ? `-${formatTime(props.overtimeMs)}`
                          : formatTime(props.remainingMs)
                        : formatTime(lengthOf(item) * 1000)}
                      {active && !isStarting && <span className="max-sm:hidden"> / {formatTime(lengthOf(item) * 1000)}</span>}
                    </span>
                    <Button
                      variant={active ? "default" : "outline"}
                      size="icon"
                      title={active ? (isPaused ? "Resume" : "Pause") : "Run this item"}
                      onClick={() => (active ? props.onPauseResume() : onRun(item, index))}
                    >
                      {active && !isPaused ? <Pause /> : <Play />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={active ? "" : "max-sm:hidden"}
                      title="Restart this item"
                      disabled={!active}
                      onClick={() => onRun(item, index)}
                    >
                      <ArrowCounterClockwise />
                    </Button>
                    <Button variant="ghost" size="icon" className="max-sm:hidden" title="Duplicate" onClick={() => duplicate(index)}>
                      <Copy />
                    </Button>
                    <Button variant="ghost" size="icon" className="max-sm:hidden" title="Delete" onClick={() => remove(index)}>
                      <Trash />
                    </Button>
                  </div>
                  {active && (
                    <div className="h-1 bg-muted">
                      <div className="h-full bg-primary transition-all" style={{ width: `${props.isOvertime ? 100 : progress}%` }} />
                    </div>
                  )}
                  {open && (
                    <div className="grid gap-4 border-t p-3 md:grid-cols-2">
                      <div className="grid content-start gap-3">
                        <div className="grid gap-2">
                          <Label className="text-xs text-muted-foreground">Name</Label>
                          <CommitInput value={item.title} onCommit={(title) => update(index, { title })} />
                        </div>
                        <DurationInput value={lengthOf(item)} onChange={(total) => update(index, splitDuration(total))} />
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              ["yellowSec", "Yellow warning at (secs left)", props.defaultYellowSec],
                              ["redSec", "Red warning at (secs left)", props.defaultRedSec],
                            ] as const
                          ).map(([key, label, fallback]) => (
                            <div key={key} className="grid gap-2">
                              <Label className="text-xs text-muted-foreground">{label}</Label>
                              <CommitInput
                                inputMode="numeric"
                                placeholder={`${fallback} (default)`}
                                value={String(item[key] || "")}
                                onCommit={(text) => update(index, { [key]: Math.max(0, Number.parseInt(text, 10) || 0) || undefined })}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="grid content-start gap-3">
                        <div className="grid gap-2">
                          <Label className="text-xs text-muted-foreground">Notes shown on the projector</Label>
                          <Textarea
                            key={item.notes || ""}
                            className="min-h-24 resize-none"
                            defaultValue={item.notes || ""}
                            placeholder="Production cues for this item..."
                            onBlur={(event) => {
                              if (event.target.value !== (item.notes || "")) update(index, { notes: event.target.value })
                            }}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-xs text-muted-foreground">Start delay</Label>
                          <DelayPicker value={item.delaySec ?? 0} onChange={(delaySec) => update(index, { delaySec })} />
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:hidden">
                          <Button variant="outline" onClick={() => duplicate(index)}>
                            <Copy />
                            Duplicate
                          </Button>
                          <Button variant="outline" onClick={() => remove(index)}>
                            <Trash />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        )}

        {items.length > 0 && (
          <div className="sticky bottom-0 grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto] border-t bg-card py-3">
            <Button variant="outline" disabled={activeIndex <= 0} onClick={() => onRun(items[activeIndex - 1], activeIndex - 1)}>
              <CaretLeft />
              Previous
            </Button>
            <Button variant="secondary" disabled={!isLive} onClick={props.onPauseResume}>
              {isPaused ? <Play /> : <Pause />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            <Button className="min-w-0 max-sm:order-first max-sm:col-span-3" disabled={!nextItem} onClick={() => onRun(nextItem, activeIndex + 1)}>
              <span className="truncate">{nextItem ? `Next: ${nextItem.title}` : "Next"}</span>
              <CaretRight />
            </Button>
            <Button variant="ghost" size="icon" title="Clear playlist" onClick={clear}>
              <Eraser />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
