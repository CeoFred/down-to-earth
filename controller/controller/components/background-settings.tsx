"use client"

import { MediaPicker } from "@/components/media-picker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import type { MediaApi } from "@/lib/media"

export type Background = {
  type: "color" | "gradient" | "image" | "video" | "animation"
  color: string
  color2: string
  angle: number
  file: string
  animation: string
  dim: number
  blur: number
}

export const defaultBackground: Background = {
  type: "color",
  color: "#000000",
  color2: "#1e3a8a",
  angle: 160,
  file: "",
  animation: "aurora",
  dim: 0,
  blur: 0,
}

const TYPES = [
  ["color", "Color"],
  ["gradient", "Gradient"],
  ["image", "Image"],
  ["video", "Video"],
  ["animation", "Animation"],
] as const

const ANIMATIONS = [
  ["aurora", "Aurora"],
  ["particles", "Particles"],
  ["waves", "Waves"],
  ["starfield", "Starfield"],
  ["bokeh", "Soft bokeh"],
  ["nebula", "Nebula"],
  ["rays", "Light rays"],
  ["ripples", "Ripples"],
  ["grid", "Neon grid"],
  ["constellation", "Constellation"],
  ["fireflies", "Fireflies"],
  ["bubbles", "Bubbles"],
  ["snow", "Snow"],
  ["rain", "Rain"],
  ["confetti", "Confetti"],
] as const

function Range({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="grid gap-2">
      <div className="flex justify-between text-xs text-muted-foreground">
        <Label className="text-xs">{label}</Label>
        <span className="tabular-nums">{value}</span>
      </div>
      <Slider aria-label={label} min={0} max={max} value={[value]} onValueChange={([next]) => onChange(next)} />
    </div>
  )
}

export function BackgroundSettings({
  api,
  value,
  onChange,
}: {
  api: MediaApi | undefined
  value: Background
  onChange: (patch: Partial<Background>) => void
}) {
  const color = (key: "color" | "color2", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <Input type="color" aria-label={label} className="h-9 w-16 p-1" value={value[key]} onChange={(event) => onChange({ [key]: event.target.value })} />
    </label>
  )

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle>Background</CardTitle>
        <CardDescription>What the audience sees behind the timer.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-3">
          <div className="flex flex-wrap gap-2">
            {TYPES.map(([type, label]) => (
              // A new kind of file needs a new choice.
              <Button key={type} size="sm" variant={value.type === type ? "default" : "outline"} onClick={() => onChange({ type, ...(value.type === type ? {} : { file: "" }) })}>
                {label}
              </Button>
            ))}
          </div>
          {value.type === "color" && color("color", "Color")}
          {value.type === "gradient" && (
            <>
              <div className="flex gap-4">
                {color("color", "From")}
                {color("color2", "To")}
              </div>
              <Range label="Direction (degrees)" value={value.angle} max={360} onChange={(angle) => onChange({ angle })} />
            </>
          )}
          {(value.type === "image" || value.type === "video") && (
            <MediaPicker key={value.type} api={api} kind={value.type} value={value.file} onChange={(file) => onChange({ file })} />
          )}
          {value.type === "animation" && (
            <div className="flex flex-wrap gap-2">
              {ANIMATIONS.map(([animation, label]) => (
                <Button key={animation} size="sm" variant={value.animation === animation ? "default" : "outline"} onClick={() => onChange({ animation })}>
                  {label}
                </Button>
              ))}
            </div>
          )}
        </div>
        <div className="grid content-start gap-4">
          <Range label="Darken" value={value.dim} max={90} onChange={(dim) => onChange({ dim })} />
          <Range label="Blur" value={value.blur} max={40} onChange={(blur) => onChange({ blur })} />
        </div>
      </CardContent>
    </Card>
  )
}
