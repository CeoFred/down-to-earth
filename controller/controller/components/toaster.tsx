"use client"

import { useEffect, useSyncExternalStore } from "react"
import { CheckCircle, Warning, WarningCircle, X } from "@phosphor-icons/react"

import {
  dismissToast,
  getToastState,
  initialToastState,
  loadToastPrefs,
  subscribeToasts,
  type ToastKind,
  type ToastPosition,
  type ToastSize,
} from "@/lib/notify"

const positions: Record<ToastPosition, string> = {
  "top-left": "top-4 left-4 items-start",
  top: "top-4 left-1/2 -translate-x-1/2 items-center",
  "top-right": "top-4 right-4 items-end",
  "bottom-left": "bottom-4 left-4 items-start",
  bottom: "bottom-4 left-1/2 -translate-x-1/2 items-center",
  "bottom-right": "bottom-4 right-4 items-end",
}

const sizes: Record<ToastSize, string> = {
  normal: "gap-2 px-3 py-2 text-sm [&_svg]:size-4",
  large: "gap-3 px-4 py-3 text-base [&_svg]:size-6",
  "extra-large": "gap-4 px-6 py-5 text-2xl [&_svg]:size-9",
}

const kinds: Record<ToastKind, { className: string; Icon: typeof CheckCircle }> = {
  success: { className: "bg-emerald-600 text-white", Icon: CheckCircle },
  warning: { className: "bg-amber-400 text-black", Icon: Warning },
  error: { className: "bg-red-600 text-white", Icon: WarningCircle },
}

export function useToastState() {
  return useSyncExternalStore(subscribeToasts, getToastState, () => initialToastState)
}

export function Toaster() {
  const { toasts, position, size } = useToastState()

  useEffect(loadToastPrefs, [])

  return (
    <div className={`pointer-events-none fixed z-[100] flex w-max max-w-[calc(100vw-2rem)] flex-col gap-2 ${positions[position]}`}>
      {toasts.map((toast) => {
        const { className, Icon } = kinds[toast.kind]
        return (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-center rounded-xl font-semibold shadow-2xl ring-1 ring-white/25 ${className} ${sizes[size]}`}
          >
            <Icon weight="fill" className="shrink-0" />
            <span>{toast.message}</span>
            {toast.action && (
              <button
                className="shrink-0 cursor-pointer rounded-md bg-white/20 px-3 py-1 font-bold hover:bg-white/30"
                onClick={() => {
                  dismissToast(toast.id)
                  toast.action?.run()
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button className="shrink-0 cursor-pointer opacity-70 hover:opacity-100" onClick={() => dismissToast(toast.id)} aria-label="Dismiss">
              <X />
            </button>
          </div>
        )
      })}
    </div>
  )
}
