// On-screen notifications. Where they appear and how big is a per-device choice.

export type ToastKind = "success" | "warning" | "error"
export type ToastAction = { label: string; run: () => void }
export type Toast = { id: number; key: string; kind: ToastKind; message: string; action?: ToastAction }
export type ToastPosition = "top-left" | "top" | "top-right" | "bottom-left" | "bottom" | "bottom-right"
export type ToastSize = "normal" | "large" | "extra-large"
export type ToastState = { toasts: Toast[]; position: ToastPosition; size: ToastSize }

const PREFS_KEY = "notification_prefs"
// Errors stay until dismissed.
const LIFETIME_MS: Record<ToastKind, number | null> = { success: 3000, warning: 6000, error: null }
// Typing saves on every key, so wait for a pause before confirming.
const SAVED_DELAY_MS = 600
// Long enough to read it and reach for Undo.
const ACTION_LIFETIME_MS = 8000

export const initialToastState: ToastState = { toasts: [], position: "top-right", size: "large" }

let state = initialToastState
let nextId = 1
const listeners = new Set<() => void>()
const expiry = new Map<number, ReturnType<typeof setTimeout>>()
const pendingSaves = new Map<string, ReturnType<typeof setTimeout>>()

function publish(next: Partial<ToastState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getToastState = () => state

export function dismissToast(id: number) {
  clearTimeout(expiry.get(id))
  expiry.delete(id)
  publish({ toasts: state.toasts.filter((toast) => toast.id !== id) })
}

// A toast replaces an earlier one with the same key.
export function notify(kind: ToastKind, message: string, key = message, action?: ToastAction) {
  state.toasts.filter((toast) => toast.key === key).forEach((toast) => dismissToast(toast.id))
  const id = nextId++
  publish({ toasts: [...state.toasts, { id, key, kind, message, action }].slice(-4) })
  const lifetime = action ? ACTION_LIFETIME_MS : LIFETIME_MS[kind]
  if (lifetime) expiry.set(id, setTimeout(() => dismissToast(id), lifetime))
}

type SaveReply = { ok?: boolean; error?: string } | undefined | unknown

// Confirms a change only once the host says it was made.
export function confirmSave(label: string, request: unknown) {
  const key = `save:${label}`
  const fail = (reason?: string) => {
    clearTimeout(pendingSaves.get(key))
    notify("error", `${label} not saved. ${reason || "Please try again."}`, key)
  }

  Promise.resolve(request as SaveReply).then(
    (reply) => {
      const result = reply as { ok?: boolean; error?: string } | undefined
      if (!result?.ok) return fail(result?.error)
      clearTimeout(pendingSaves.get(key))
      pendingSaves.set(
        key,
        setTimeout(() => notify("success", `${label} saved`, key), SAVED_DELAY_MS),
      )
    },
    (error: Error) => fail(error?.message),
  )
}

export function loadToastPrefs() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PREFS_KEY) || "{}")
    publish({ position: saved.position || state.position, size: saved.size || state.size })
  } catch {
    // Keep the defaults.
  }
}

export function setToastPrefs(prefs: Partial<Pick<ToastState, "position" | "size">>) {
  publish(prefs)
  window.localStorage.setItem(PREFS_KEY, JSON.stringify({ position: state.position, size: state.size }))
}
