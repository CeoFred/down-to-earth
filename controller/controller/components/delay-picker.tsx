"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { CommitInput } from "@/components/commit-input"

const CHOICES = [0, 3, 5, 10]

/** Seconds to count down before a timer starts. */
export function DelayPicker({
  value,
  onChange,
}: {
  value: number
  onChange: (seconds: number) => void
}) {
  const [customOpen, setCustomOpen] = useState(false)
  const isCustom = customOpen || !CHOICES.includes(value)

  return (
    <div className="flex flex-wrap items-center gap-2">
      {CHOICES.map((option) => (
        <Button
          key={option}
          type="button"
          size="sm"
          variant={!isCustom && value === option ? "default" : "outline"}
          onClick={() => {
            setCustomOpen(false)
            onChange(option)
          }}
        >
          {option === 0 ? "No delay" : `${option}s`}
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
          value={String(value)}
          onCommit={(text) => onChange(Math.min(600, Math.max(0, Number.parseInt(text, 10) || 0)))}
        />
      )}
    </div>
  )
}
