"use client"

import { useEffect, useRef, useState } from "react"

import { formatClock } from "@/lib/clock"

const YELLOW = 60
const RED = 30
const MAX_OVERTIME = 5999

const presets = [
  { label: "30s", seconds: 30 },
  { label: "1m", seconds: 60 },
  { label: "5m", seconds: 300 },
  { label: "10m", seconds: 600 },
]

const keyClass =
  "min-h-13 cursor-pointer rounded-xl bg-key font-semibold text-white hover:bg-key-hover active:translate-y-0.5"
const fieldClass =
  "mt-1 block h-12 w-full rounded-xl border border-[#7c8270] bg-black px-3.5 text-white placeholder:text-[#a5a999]"

/** A small working copy of the app's timer. The sky behind it follows the warnings. */
export function PlayableTimer() {
  const [duration, setDuration] = useState(120)
  // Starts just above the yellow warning, so a visitor sees the change.
  const [left, setLeft] = useState(68)
  const [running, setRunning] = useState(false)
  const [title, setTitle] = useState("Introduction")
  const [message, setMessage] = useState("")
  const [shakes, setShakes] = useState(0)
  const stage = useRef<HTMLDivElement>(null)
  const touched = useRef(false)

  useEffect(() => {
    if (!running) return
    const tick = setInterval(
      () => setLeft((value) => Math.max(-MAX_OVERTIME, value - 1)),
      1000
    )
    return () => clearInterval(tick)
  }, [running])

  // Starts by itself the first time it is on screen, unless the visitor prefers less motion.
  useEffect(() => {
    const node = stage.current
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        if (!touched.current) setRunning(true)
      },
      { threshold: 0.5 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const act = (change: () => void) => () => {
    touched.current = true
    change()
  }

  const level = left <= RED ? "red" : left <= YELLOW ? "yellow" : "calm"
  const digits = { calm: "text-white", yellow: "text-warn", red: "text-alarm" }[
    level
  ]
  const share = (seconds: number) =>
    `${Math.min(100, Math.max(0, (seconds / duration) * 100))}%`
  const red = Math.min(RED, duration)
  const yellow = Math.min(YELLOW, duration) - red

  return (
    <>
      <div
        aria-hidden="true"
        className={`sky-tint bg-[#93590a] ${level === "yellow" ? "opacity-100" : "opacity-0"}`}
      />
      <div
        aria-hidden="true"
        className={`sky-tint bg-[#9a2a1c] ${level === "red" ? "opacity-100" : "opacity-0"}`}
      />

      <div className="relative mx-auto max-w-[1200px]">
        <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-4">
          <h2 className="title flex-[1_1_480px]">Take the controls</h2>
          <p className="flex-[0_1_420px] text-xl">
            This is a small working copy of the timer. Press anything. Watch the
            sky at one minute, then at thirty seconds.
          </p>
        </div>

        <div
          ref={stage}
          key={shakes}
          className={`mt-8 overflow-hidden rounded-t-2xl bg-black text-center text-white ${shakes ? "shake" : ""}`}
        >
          <div className="px-4 pt-5 pb-3">
            <p className="min-h-[1.2em] text-[clamp(1.25rem,2.4vw,1.9rem)] leading-tight font-medium [overflow-wrap:anywhere] text-[#d6d6d6]">
              {title}
            </p>
            <div
              role="timer"
              aria-label="Demo timer"
              className={`text-[clamp(6rem,19vw,14.5rem)] leading-[0.98] font-extrabold tracking-[-0.01em] tabular-nums ${digits}`}
            >
              {formatClock(left)}
            </div>
            <p className="mt-2 min-h-[1.3em] text-[clamp(1.25rem,2.4vw,1.9rem)] leading-[1.3] font-medium [overflow-wrap:anywhere]">
              {message || (left < 0 ? "Time's up" : "")}
            </p>
          </div>
          <div aria-hidden="true" className="relative flex h-7 bg-[#222]">
            <span
              className="bg-go"
              style={{ width: share(duration - red - yellow) }}
            />
            <span className="bg-warn" style={{ width: share(yellow) }} />
            <span className="bg-stop" style={{ width: share(red) }} />
            <span
              className="absolute inset-y-0 left-0 bg-[#1c1c1c]"
              style={{ width: share(duration - left) }}
            />
          </div>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(290px,100%),1fr))] gap-5 rounded-b-2xl bg-ink p-5 text-white">
          <div className="grid grid-cols-2 content-start gap-2">
            <button
              type="button"
              onClick={act(() => setRunning(!running))}
              className="col-span-2 min-h-[4.5rem] cursor-pointer rounded-xl bg-cream text-2xl font-bold text-ink hover:bg-white active:translate-y-0.5"
            >
              {running ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={act(() => {
                setRunning(false)
                setLeft(duration)
              })}
              className={keyClass}
            >
              Reset
            </button>
            <button
              type="button"
              onClick={act(() => setShakes(shakes + 1))}
              className={keyClass}
            >
              Get attention
            </button>
          </div>

          <div className="grid content-start gap-2">
            <label className="text-base">
              Drag through time
              <input
                type="range"
                min={0}
                max={duration}
                value={Math.min(duration, Math.max(0, duration - left))}
                aria-valuetext={`${formatClock(left)} left`}
                onChange={(event) => {
                  touched.current = true
                  setLeft(duration - Number(event.target.value))
                }}
                className="block h-11 w-full accent-white"
              />
            </label>
            <div className="grid grid-cols-4 gap-2">
              {presets.map(({ label, seconds }) => (
                <button
                  key={label}
                  type="button"
                  onClick={act(() => {
                    setDuration(seconds)
                    setLeft(seconds)
                    setRunning(true)
                  })}
                  className={keyClass}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid content-start gap-2.5">
            <label className="text-base">
              Title
              <input
                type="text"
                maxLength={30}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className={fieldClass}
              />
            </label>
            <label className="text-base">
              Message to the stage
              <input
                type="text"
                maxLength={40}
                value={message}
                placeholder="Two more questions"
                onChange={(event) => setMessage(event.target.value)}
                className={fieldClass}
              />
            </label>
          </div>
        </div>
      </div>
    </>
  )
}
