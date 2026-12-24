"use client"

import { useState } from "react"

import { Input } from "@/components/ui/input"
import { joinDuration, parseDuration, splitDuration } from "@/lib/duration"

const fields = [
  { name: "hours", label: "Hours", step: 3600 },
  { name: "minutes", label: "Minutes", step: 60 },
  { name: "seconds", label: "Seconds", step: 1 },
] as const

type Editing = { field: string; text: string; base: ReturnType<typeof splitDuration> }

/**
 * HH : MM : SS. Arrows step a field, and any field also takes a whole duration
 * such as 1h30m, 90m or 1:30:00.
 */
export function DurationInput({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const parts = splitDuration(value)

  const finish = () => {
    const whole = editing && parseDuration(editing.text)
    if (typeof whole === "number") onChange(whole)
    setEditing(null)
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {fields.map(({ name, label, step }) => (
        <label key={name} className="grid gap-1 text-center">
          <Input
            aria-label={label}
            className="h-11 text-center text-lg tabular-nums"
            value={editing?.field === name ? editing.text : String(parts[name]).padStart(2, "0")}
            onFocus={(event) => {
              setEditing({ field: name, text: String(parts[name]), base: parts })
              const input = event.target
              requestAnimationFrame(() => input.select())
            }}
            onChange={(event) => {
              const text = event.target.value
              const base = editing?.base ?? parts
              setEditing({ field: name, text, base })
              // Digits apply as typed; "90m" and the like wait until you leave.
              if (/^\d*$/.test(text)) onChange(joinDuration({ ...base, [name]: Number(text) }))
            }}
            onBlur={finish}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur()
              if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
              event.preventDefault()
              const next = Math.max(0, value + (event.key === "ArrowUp" ? step : -step))
              const base = splitDuration(next)
              onChange(next)
              setEditing({ field: name, text: String(base[name]), base })
            }}
          />
          <span className="text-xs text-muted-foreground">{label}</span>
        </label>
      ))}
    </div>
  )
}
