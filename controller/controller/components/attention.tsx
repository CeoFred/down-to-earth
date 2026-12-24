"use client"

import { useState } from "react"
import { GearSix, Lightning, Stop, X } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export type AttentionOptions = {
  area: "timer" | "screen" | "notes"
  effect: "shake" | "flash" | "pulse" | "zoom" | "strobe" | "glow"
  strength: "low" | "medium" | "high"
  color: string
  durationSec: number
  sound: boolean
}

export type AttentionFavorite = AttentionOptions & { id: string; name: string }

export const defaultAttention: AttentionOptions = {
  area: "timer",
  effect: "shake",
  strength: "medium",
  color: "#ffffff",
  durationSec: 3,
  sound: true,
}

const DURATIONS = [1, 3, 5, 10, 30, 0]

type Props = {
  options: AttentionOptions
  favorites: AttentionFavorite[]
  active: boolean
  onFire: (options: AttentionOptions) => void
  onStop: () => void
  onChange: (options: AttentionOptions) => void
  onFavorites: (favorites: AttentionFavorite[]) => void
}

function Choices<T extends string | number>({
  label,
  value,
  choices,
  onChange,
}: {
  label: string
  value: T
  choices: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <div className="grid gap-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex flex-wrap gap-2">
        {choices.map(([choice, text]) => (
          <Button key={choice} size="sm" variant={value === choice ? "default" : "outline"} onClick={() => onChange(choice)}>
            {text}
          </Button>
        ))}
      </div>
    </div>
  )
}

export function Attention({ options, favorites, active, onFire, onStop, onChange, onFavorites }: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const set = (patch: Partial<AttentionOptions>) => onChange({ ...options, ...patch })

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {favorites.map((favorite) => (
        <Button key={favorite.id} size="sm" variant="secondary" onClick={() => onFire(favorite)}>
          {favorite.name}
        </Button>
      ))}
      {active ? (
        <Button variant="destructive" onClick={onStop}>
          <Stop weight="fill" />
          Stop
        </Button>
      ) : (
        <Button variant="outline" onClick={() => onFire(options)} title="Get attention">
          <Lightning />
          Attention
        </Button>
      )}
      <Button variant="ghost" size="icon" onClick={() => setOpen(true)} title="Attention settings">
        <GearSix />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Get attention</DialogTitle>
            <DialogDescription>What the lightning button does.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Choices label="Where" value={options.area} onChange={(area) => set({ area })} choices={[["timer", "Timer only"], ["screen", "Whole screen"], ["notes", "Notes only"]]} />
            <Choices
              label="Effect"
              value={options.effect}
              onChange={(effect) => set({ effect })}
              choices={[["shake", "Shake"], ["flash", "Flash"], ["pulse", "Pulse"], ["zoom", "Zoom"], ["strobe", "Color strobe"], ["glow", "Border glow"]]}
            />
            <Choices label="Strength" value={options.strength} onChange={(strength) => set({ strength })} choices={[["low", "Low"], ["medium", "Medium"], ["high", "High"]]} />
            <Choices
              label="How long"
              value={options.durationSec}
              onChange={(durationSec) => set({ durationSec })}
              choices={DURATIONS.map((seconds) => [seconds, seconds ? `${seconds}s` : "Until stopped"] as [number, string])}
            />
            <div className="flex items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-sm">
                Color
                <Input type="color" className="h-9 w-16 p-1" value={options.color} onChange={(event) => set({ color: event.target.value })} />
              </label>
              <label className="flex items-center gap-2 text-sm">
                Sound
                <Switch checked={options.sound} onCheckedChange={(sound) => set({ sound })} />
              </label>
            </div>
            <Button onClick={() => (active ? onStop() : onFire(options))} variant={active ? "destructive" : "default"}>
              {active ? "Stop" : "Try it on the projector"}
            </Button>

            <form
              className="flex gap-2 border-t pt-4"
              onSubmit={(event) => {
                event.preventDefault()
                if (!name.trim()) return
                onFavorites([...favorites, { ...options, id: Date.now().toString(36), name: name.trim() }])
                setName("")
              }}
            >
              <Input aria-label="Favorite name" placeholder="Save these as a one-tap button: Wrap up" value={name} onChange={(event) => setName(event.target.value)} />
              <Button type="submit" variant="secondary" disabled={!name.trim()}>
                Save
              </Button>
            </form>
            {favorites.map((favorite) => (
              <div key={favorite.id} className="flex items-center justify-between text-sm">
                {favorite.name}
                <Button variant="ghost" size="icon" title={`Remove ${favorite.name}`} onClick={() => onFavorites(favorites.filter((other) => other.id !== favorite.id))}>
                  <X />
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
