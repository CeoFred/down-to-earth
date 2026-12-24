"use client"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"

export type Size = number | string

const PRESETS = [
  ["Small", 25],
  ["Medium", 50],
  ["Large", 75],
  ["Huge", 100],
] as const

export function TextSize({
  label,
  value,
  onChange,
  allowAuto = true,
}: {
  label: string
  value: Size
  onChange: (value: Size) => void
  allowAuto?: boolean
}) {
  const position = typeof value === "number" ? value : 50

  return (
    <div className="grid gap-2">
      <div className="flex justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="text-xs text-muted-foreground tabular-nums">{value === "auto" ? "Fits automatically" : position}</span>
      </div>
      <Slider aria-label={label} min={0} max={100} step={1} value={[position]} onValueChange={([next]) => onChange(next)} />
      <div className="flex flex-wrap gap-1">
        {PRESETS.map(([name, preset]) => (
          <Button key={name} size="sm" variant={value === preset ? "default" : "outline"} onClick={() => onChange(preset)}>
            {name}
          </Button>
        ))}
        {allowAuto && (
          <Button size="sm" variant={value === "auto" ? "default" : "outline"} onClick={() => onChange("auto")}>
            Fit automatically
          </Button>
        )}
      </div>
    </div>
  )
}
