"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type UpdateState = {
  mode: "auto" | "notify" | "off"
  currentVersion: string
  status: "off" | "idle" | "checking" | "up-to-date" | "available" | "downloading" | "downloaded" | "error"
  version: string | null
  percent: number
  canInstall: boolean
}

// Only the desktop app has these (preload.js). Phone and browser remotes don't,
// so they see nothing and can't trigger an install.
type UpdateBridge = {
  getUpdateState?: () => Promise<UpdateState>
  checkForUpdates?: () => Promise<UpdateState | null>
  installUpdate?: () => Promise<boolean>
  onUpdateState?: (cb: (state: UpdateState) => void) => () => void
}

const getBridge = () => (typeof window === "undefined" ? undefined : (window.timerAPI as UpdateBridge | undefined))

function useUpdates() {
  const [state, setState] = useState<UpdateState | null>(null)

  useEffect(() => {
    const bridge = getBridge()
    if (!bridge?.getUpdateState) return
    const unsubscribe = bridge.onUpdateState?.(setState)
    bridge.getUpdateState().then(setState)
    return unsubscribe
  }, [])

  return state
}

function describe(state: UpdateState) {
  switch (state.status) {
    case "checking":
      return "Checking for updates…"
    case "up-to-date":
      return "You have the latest version."
    case "available":
      if (state.mode === "notify") return `Version ${state.version} is available.`
      return `Version ${state.version} is available. It downloads when the timer is idle.`
    case "downloading":
      return `Downloading version ${state.version} (${state.percent}%)`
    case "downloaded":
      if (state.canInstall) return `Version ${state.version} is ready to install.`
      return `Version ${state.version} is ready. Reset the timer to install it.`
    case "error":
      return "Couldn't check for updates. Check your internet connection."
    default:
      return ""
  }
}

function UpdateAction({ state }: { state: UpdateState }) {
  const install = () => getBridge()?.installUpdate?.()

  if (state.status === "available" && state.mode === "notify") {
    return (
      <Button size="sm" onClick={install}>
        Download
      </Button>
    )
  }
  if (state.status === "downloaded") {
    return (
      <Button size="sm" disabled={!state.canInstall} onClick={install}>
        Restart to update
      </Button>
    )
  }
  return null
}

export function UpdateBanner() {
  const state = useUpdates()
  const pending =
    state && (state.status === "available" || state.status === "downloading" || state.status === "downloaded")
  if (!pending) return null

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-2">
      <p className="text-sm">{describe(state)}</p>
      <UpdateAction state={state} />
    </div>
  )
}

export function UpdateCard() {
  const state = useUpdates()
  if (!state) return null

  const busy = state.status === "checking" || state.status === "downloading" || state.status === "downloaded"

  return (
    <Card>
      <CardHeader>
        <CardTitle>Updates</CardTitle>
        <CardDescription>Version {state.currentVersion}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {state.mode === "off" ? (
          <p className="text-sm text-muted-foreground">Update checks are off in development builds.</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{describe(state)}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => getBridge()?.checkForUpdates?.()}>
                Check for updates
              </Button>
              <UpdateAction state={state} />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
