"use client"

import { useState } from "react"
import { CalendarBlank, CaretDown, CaretLeft, CaretRight, CaretUp } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { toTarget } from "@/lib/event-countdown"

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]

// "YYYY-MM-DDTHH:mm:ss" on the host's wall clock; seconds may be missing.
function parse(value: string) {
  const [year, month, day, hour, minute, second] = value.split(/[-T:]/).map((part) => Number(part) || 0)
  return year ? new Date(year, month - 1, day, hour, minute, second || 0) : new Date()
}

const describe = (date: Date) =>
  date.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

// The six weeks around a month, starting on a Monday.
function monthDays(month: Date) {
  const lead = (month.getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, at) => new Date(month.getFullYear(), month.getMonth(), at + 1 - lead))
}

/** Hours, minutes or seconds: type it, or step with the arrows. */
function TimeUnit({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  // Stepping past either end wraps round.
  const step = (by: number) => {
    setDraft(null)
    onChange((value + by + max + 1) % (max + 1))
  }

  return (
    <div className="grid justify-items-center gap-1">
      <Button variant="ghost" size="icon-sm" aria-label={`${label} up`} onClick={() => step(1)}>
        <CaretUp />
      </Button>
      <Input
        aria-label={label}
        inputMode="numeric"
        className="h-11 w-16 text-center text-lg tabular-nums"
        value={draft ?? String(value).padStart(2, "0")}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, "").slice(-2)
          setDraft(text)
          onChange(Math.min(max, Number(text)))
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
          event.preventDefault()
          step(event.key === "ArrowUp" ? 1 : -1)
        }}
      />
      <Button variant="ghost" size="icon-sm" aria-label={`${label} down`} onClick={() => step(-1)}>
        <CaretDown />
      </Button>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

function Picker({ value, allowPast, onPick, onCancel }: { value: string; allowPast: boolean; onPick: (value: string) => void; onCancel: () => void }) {
  const [chosen, setChosen] = useState(() => parse(value))
  const [month, setMonth] = useState(() => new Date(chosen.getFullYear(), chosen.getMonth(), 1))
  // Read once when the picker opens, and again when the time is set.
  const [today] = useState(() => new Date())
  const [passed, setPassed] = useState(false)
  const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const tooEarly = !allowPast && (passed || chosen <= today)

  const update = (next: Date) => {
    setPassed(false)
    setChosen(next)
  }
  const setTime = (hour: number, minute: number, second: number) =>
    update(new Date(chosen.getFullYear(), chosen.getMonth(), chosen.getDate(), hour, minute, second))
  const move = (months: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + months, 1)
    setMonth(!allowPast && next < firstMonth ? firstMonth : next)
  }
  const atStart = !allowPast && month <= firstMonth

  const set = () => {
    // The moment may have gone by while the picker was open.
    if (!allowPast && chosen <= new Date()) return setPassed(true)
    onPick(toTarget(chosen))
  }

  const arrow = (label: string, months: number, icon: React.ReactNode) => (
    <Button variant="ghost" size="sm" aria-label={label} disabled={months < 0 && atStart} onClick={() => move(months)}>
      {icon}
    </Button>
  )

  return (
    <>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <div className="flex">
            {arrow("Previous year", -12, <span aria-hidden="true">«</span>)}
            {arrow("Previous month", -1, <CaretLeft />)}
          </div>
          <span className="font-medium" aria-live="polite">
            {month.toLocaleString(undefined, { month: "long", year: "numeric" })}
          </span>
          <div className="flex">
            {arrow("Next month", 1, <CaretRight />)}
            {arrow("Next year", 12, <span aria-hidden="true">»</span>)}
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day) => (
            <span key={day} className="text-xs text-muted-foreground">
              {day}
            </span>
          ))}
          {monthDays(month).map((day) => {
            const selected = sameDay(day, chosen)
            const outside = day.getMonth() !== month.getMonth()
            return (
              <Button
                key={day.toDateString()}
                size="sm"
                variant={selected ? "default" : sameDay(day, today) ? "outline" : "ghost"}
                className={outside ? "px-0 tabular-nums opacity-40" : "px-0 tabular-nums"}
                disabled={!allowPast && day < startOfToday}
                aria-label={day.toLocaleDateString(undefined, { dateStyle: "full" })}
                aria-pressed={selected}
                onClick={() => {
                  update(new Date(day.getFullYear(), day.getMonth(), day.getDate(), chosen.getHours(), chosen.getMinutes(), chosen.getSeconds()))
                  setMonth(new Date(day.getFullYear(), day.getMonth(), 1))
                }}
              >
                {day.getDate()}
              </Button>
            )
          })}
        </div>
      </div>

      <div className="flex justify-center gap-3">
        <TimeUnit label="Hours" max={23} value={chosen.getHours()} onChange={(hour) => setTime(hour, chosen.getMinutes(), chosen.getSeconds())} />
        <TimeUnit label="Minutes" max={59} value={chosen.getMinutes()} onChange={(minute) => setTime(chosen.getHours(), minute, chosen.getSeconds())} />
        <TimeUnit label="Seconds" max={59} value={chosen.getSeconds()} onChange={(second) => setTime(chosen.getHours(), chosen.getMinutes(), second)} />
      </div>
      <div className="flex justify-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setTime(0, 0, 0)}>
          Midnight
        </Button>
        <Button variant="outline" size="sm" onClick={() => setTime(12, 0, 0)}>
          Noon
        </Button>
      </div>

      <p className={tooEarly ? "text-center text-xs text-destructive" : "text-center text-xs text-muted-foreground"} aria-live="polite">
        {tooEarly ? "Choose a time in the future." : describe(chosen)}
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={tooEarly} onClick={set}>
          Set date and time
        </Button>
      </DialogFooter>
    </>
  )
}

/**
 * `allowPast` is for devices whose clock may not be the host's: only the host
 * can then say whether a time has passed.
 */
export function DateTimePicker({ label, value, allowPast, onChange }: { label: string; value: string; allowPast: boolean; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button variant="outline" className="justify-start gap-2 font-normal tabular-nums" aria-label={`${label}: ${describe(parse(value))}`} onClick={() => setOpen(true)}>
        <CalendarBlank />
        {describe(parse(value))}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>When the countdown reaches zero.</DialogDescription>
          </DialogHeader>
          <Picker
            value={value}
            allowPast={allowPast}
            onCancel={() => setOpen(false)}
            onPick={(next) => {
              setOpen(false)
              if (next !== value) onChange(next)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
