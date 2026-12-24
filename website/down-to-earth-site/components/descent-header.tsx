"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { HeaderBar, LogoLink, headerLinkClass } from "@/components/site-chrome"
import { clockAt, formatClock } from "@/lib/clock"

const START = 600

/** The home page header. Its clock runs from 10:00 to 00:00 as the page is scrolled. */
export function DescentHeader() {
  const [seconds, setSeconds] = useState(START)
  const [position, setPosition] = useState(0)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const length = document.documentElement.scrollHeight - window.innerHeight
      const stops = [
        ...document.querySelectorAll<HTMLElement>("[data-seconds]"),
      ].map((section) => ({
        top: section.getBoundingClientRect().top + window.scrollY,
        seconds: Number(section.dataset.seconds),
      }))
      if (stops[0]) stops[0].top = 0
      setSeconds(clockAt(stops, window.scrollY))
      setPosition(length > 0 ? Math.round((window.scrollY / length) * 1000) : 0)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(measure)
    }

    schedule()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [])

  const scrub = (value: number) => {
    const length = document.documentElement.scrollHeight - window.innerHeight
    setPosition(value)
    window.scrollTo({ top: (value / 1000) * length, behavior: "instant" })
  }

  const colour =
    seconds <= 30 ? "text-alarm" : seconds <= 60 ? "text-warn" : "text-white"

  return (
    <HeaderBar>
      <LogoLink />
      <div
        role="timer"
        aria-label="Page clock"
        className={`w-[5.6rem] flex-none text-[1.75rem] leading-none font-bold tabular-nums sm:w-28 sm:text-[2.1rem] ${colour}`}
      >
        {formatClock(seconds)}
      </div>
      <input
        type="range"
        min={0}
        max={1000}
        value={position}
        onChange={(event) => scrub(Number(event.target.value))}
        aria-label="Drag through the page"
        aria-valuetext={formatClock(seconds)}
        className="capsule-slider min-w-0 flex-1"
      />
      <nav aria-label="Main" className="hidden gap-6 md:flex">
        <a href="#try" className={headerLinkClass}>
          Try it
        </a>
        <Link href="/how-to" className={headerLinkClass}>
          How to
        </Link>
        <a href="#faq" className={headerLinkClass}>
          Questions
        </a>
      </nav>
    </HeaderBar>
  )
}
