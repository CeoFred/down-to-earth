"use client"

import { Play } from "@phosphor-icons/react"

import { CommitInput } from "@/components/commit-input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"

export type Show = {
  transitionSec: number
  timeUpMessage: string
  showTransition: boolean
  endMessage: string
  theme: string
}

const THEMES = [
  ["cinematic", "Cinematic"],
  ["bold", "Bold"],
  ["minimal", "Minimal"],
  ["neon", "Neon"],
  ["sunset", "Sunset"],
  ["liquid", "Liquid fill"],
  ["orbit", "Orbit"],
  ["sonar", "Sonar"],
  ["segments", "Segments"],
  ["flip", "Flip clock"],
  ["punch", "Big punch"],
  ["wipe", "Wipe"],
  ["synthwave", "Synthwave"],
  ["spotlight", "Spotlight"],
]

export const defaultShow: Show = {
  transitionSec: 10,
  timeUpMessage: "Time's up",
  showTransition: true,
  endMessage: "Thank you",
  theme: "cinematic",
}

type Props = {
  show: Show
  autoAdvance: boolean
  isRunning: boolean
  onChange: (patch: Partial<Show>) => void
  onPreview: () => void
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border bg-background/40 px-3 py-2 text-sm">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}

export function ShowSettings({ show, autoAdvance, isRunning, onChange, onPreview }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Between items</CardTitle>
        <CardDescription>What the audience sees as the playlist moves along.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-3">
          <Toggle label="Show a transition screen" checked={show.showTransition} onChange={(showTransition) => onChange({ showTransition })} />
          <p className="text-xs text-muted-foreground">
            {!autoAdvance
              ? "Items only move on by themselves when Auto-advance is on, under Settings."
              : show.showTransition
                ? "The countdown to the next item fills the screen."
                : "The next item starts as soon as time is up."}
          </p>
          <div className="grid gap-2">
            <Label className="text-xs text-muted-foreground">Time before the next item (3 to 300 seconds)</Label>
            <CommitInput
              aria-label="Time before the next item"
              inputMode="numeric"
              disabled={!show.showTransition}
              value={String(show.transitionSec)}
              onCommit={(text) => onChange({ transitionSec: Math.min(300, Math.max(3, Number.parseInt(text, 10) || 10)) })}
            />
          </div>
        </div>
        <div className="grid content-start gap-3">
          <div className="grid gap-2">
            <Label className="text-xs text-muted-foreground">Message when time is up</Label>
            <CommitInput aria-label="Message when time is up" value={show.timeUpMessage} onCommit={(timeUpMessage) => onChange({ timeUpMessage })} />
          </div>
          <div className="grid gap-2">
            <Label className="text-xs text-muted-foreground">Closing message after the last item</Label>
            <CommitInput aria-label="Closing message" value={show.endMessage} onCommit={(endMessage) => onChange({ endMessage })} />
          </div>
          <div className="grid gap-2">
            <Label className="text-xs text-muted-foreground">Transition style</Label>
            <div className="flex gap-2">
              <Select value={show.theme} onValueChange={(theme) => onChange({ theme })}>
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {THEMES.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" disabled={isRunning} onClick={onPreview}>
                <Play />
                Preview
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Preview plays on the projector, so the audience sees it.</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
