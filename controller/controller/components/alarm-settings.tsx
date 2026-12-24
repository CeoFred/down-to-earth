"use client"

import { useEffect, useState } from "react"
import { BellRinging, Stop } from "@phosphor-icons/react"

import { MediaPicker } from "@/components/media-picker"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { loadSounds, playAlarm, stopAlarm, type AlarmSettings as Alarm } from "@/lib/alarm"
import type { MediaApi } from "@/lib/media"

const REPEATS = [
  [1, "Once"],
  [2, "Twice"],
  [3, "3 times"],
  [5, "5 times"],
  [0, "Until stopped"],
] as const

export function AlarmSettings({
  api,
  sound,
  alarm,
  onSound,
  onChange,
}: {
  api: MediaApi | undefined
  sound: string
  alarm: Alarm
  onSound: (sound: string) => void
  onChange: (patch: Partial<Alarm>) => void
}) {
  const [sounds, setSounds] = useState<{ id: string; name: string }[]>([])
  const custom = sound.startsWith("file:")
  const [volume, setVolume] = useState<number | null>(null)

  useEffect(() => {
    void loadSounds().then((loaded) => setSounds(loaded?.list || []))
  }, [])

  return (
    <div className="grid gap-3 rounded-lg border bg-background/40 p-3">
      <div className="grid gap-2">
        <Label className="text-xs text-muted-foreground">Alarm sound when time is up</Label>
        <Select value={custom ? "custom" : sound} onValueChange={(value) => onSound(value === "custom" ? "file:" : value)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sounds.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
            <SelectItem value="custom">My own sound</SelectItem>
            <SelectItem value="none">None</SelectItem>
          </SelectContent>
        </Select>
        {custom && <MediaPicker api={api} kind="audio" value={sound.slice(5)} onChange={(name) => onSound(`file:${name}`)} />}
      </div>
      <div className="grid gap-2">
        <div className="flex justify-between text-xs text-muted-foreground">
          <Label className="text-xs">Volume</Label>
          <span className="tabular-nums">{volume ?? alarm.volume}</span>
        </div>
        <Slider
          aria-label="Volume"
          min={0}
          max={100}
          value={[volume ?? alarm.volume]}
          onValueChange={([next]) => setVolume(next)}
          onValueCommit={([next]) => {
            setVolume(null)
            onChange({ volume: next })
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-2">
          <Label className="text-xs text-muted-foreground">Repeat</Label>
          <Select value={String(alarm.repeat)} onValueChange={(value) => onChange({ repeat: Number(value) })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REPEATS.map(([value, label]) => (
                <SelectItem key={value} value={String(value)}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label className="text-xs text-muted-foreground">Play on</Label>
          <Select value={alarm.output} onValueChange={(value) => onChange({ output: value as Alarm["output"] })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="controller">Controllers</SelectItem>
              <SelectItem value="projector">Projector</SelectItem>
              <SelectItem value="both">Both</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => playAlarm(sound, alarm)}>
          <BellRinging />
          Preview
        </Button>
        <Button variant="outline" onClick={stopAlarm}>
          <Stop />
          Stop
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Preview plays on this device.</p>
    </div>
  )
}
