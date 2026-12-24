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
  showNextTitle: boolean
  showRundown: boolean
  showNextLine: boolean
  endMessage: string
  theme: "cinematic" | "bold" | "minimal"
}

export const defaultShow: Show = {
  transitionSec: 10,
  timeUpMessage: "Time's up",
  showNextTitle: true,
  showRundown: true,
  showNextLine: false,
  endMessage: "Thank you",
  theme: "cinematic",
}

type Props = {
  show: Show
  autoAdvance: boolean
  isRunning: boolean
  onAutoAdvance: (on: boolean) => void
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

export function ShowSettings({ show, autoAdvance, isRunning, onAutoAdvance, onChange, onPreview }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Between items</CardTitle>
        <CardDescription>What the audience sees as the playlist moves along.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-3">
          <Toggle label="Advance automatically" checked={autoAdvance} onChange={onAutoAdvance} />
          <Toggle label="Show the next item's title" checked={show.showNextTitle} onChange={(showNextTitle) => onChange({ showNextTitle })} />
          <Toggle label="Show “3 of 5” during the show" checked={show.showRundown} onChange={(showRundown) => onChange({ showRundown })} />
          <Toggle label="Show a “Next: …” line" checked={show.showNextLine} onChange={(showNextLine) => onChange({ showNextLine })} />
        </div>
        <div className="grid content-start gap-3">
          <div className="grid gap-2">
            <Label className="text-xs text-muted-foreground">Time before the next item (3 to 300 seconds)</Label>
            <CommitInput
              aria-label="Time before the next item"
              inputMode="numeric"
              value={String(show.transitionSec)}
              onCommit={(text) => onChange({ transitionSec: Math.min(300, Math.max(3, Number.parseInt(text, 10) || 10)) })}
            />
          </div>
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
              <Select value={show.theme} onValueChange={(theme) => onChange({ theme: theme as Show["theme"] })}>
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cinematic">Cinematic</SelectItem>
                  <SelectItem value="bold">Bold</SelectItem>
                  <SelectItem value="minimal">Minimal</SelectItem>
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
