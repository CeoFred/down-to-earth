"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { CommitInput } from "@/components/commit-input"

const CHOICES = [0, 3, 5, 10]

/** Seconds to count down before a timer starts. `undefined` means "use the default". */
export function DelayPicker({
  value,
  onChange,
  allowDefault = false,
}: {
  value: number | undefined
  onChange: (seconds: number | undefined) => void
  allowDefault?: boolean
}) {
  const [customOpen, setCustomOpen] = useState(false)
  const isCustom = customOpen || (value !== undefined && !CHOICES.includes(value))
  const options: (number | undefined)[] = allowDefault ? [undefined, ...CHOICES] : CHOICES

  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map((option) => (
        <Button
          key={option ?? "default"}
          type="button"
          size="sm"
          variant={!isCustom && value === option ? "default" : "outline"}
          onClick={() => {
            setCustomOpen(false)
            onChange(option)
          }}
        >
          {option === undefined ? "Default" : option === 0 ? "No delay" : `${option}s`}
        </Button>
      ))}
      <Button type="button" size="sm" variant={isCustom ? "default" : "outline"} onClick={() => setCustomOpen(true)}>
        Custom
      </Button>
      {isCustom && (
        <CommitInput
          aria-label="Custom delay in seconds"
          className="h-8 w-20"
          inputMode="numeric"
          placeholder="secs"
          value={String(value ?? "")}
          onCommit={(text) => onChange(Math.min(600, Math.max(0, Number.parseInt(text, 10) || 0)))}
        />
      )}
    </div>
  )
}
