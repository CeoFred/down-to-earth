import Image from "next/image"
import Link from "next/link"

import { version } from "@/lib/release"

export const headerLinkClass = "py-2.5 text-base text-white hover:text-sand"

export function LogoLink() {
  return (
    <Link href="/" aria-label="Down to Earth home" className="flex-none">
      <Image
        src="/brand/logo-mark.webp"
        alt=""
        width={44}
        height={44}
        loading="eager"
        className="size-11 rounded-[10px]"
      />
    </Link>
  )
}

export function HeaderBar({ children }: { children: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 bg-space text-white">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-2.5 px-4 sm:gap-5 sm:px-5">
        {children}
        <Link
          href="/#downloads"
          className="flex-none rounded-[10px] bg-cream px-3.5 py-2.5 text-base leading-6 font-semibold text-ink hover:bg-white"
        >
          Download
        </Link>
      </div>
    </header>
  )
}

/** For pages without the scroll clock. */
export function SiteHeader() {
  return (
    <HeaderBar>
      <LogoLink />
      <Link href="/" className="mr-auto hidden text-lg font-semibold sm:block">
        Down to Earth
      </Link>
      <nav aria-label="Main" className="ml-auto flex gap-6 sm:ml-0">
        <Link href="/#try" className={headerLinkClass}>
          Try it
        </Link>
        <Link href="/#faq" className={`${headerLinkClass} hidden sm:block`}>
          Questions
        </Link>
      </nav>
    </HeaderBar>
  )
}

export function SiteFooter({ children }: { children?: React.ReactNode }) {
  return (
    <footer className="bg-bedrock px-5 py-10 text-base text-clay">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <span>Down to Earth {version}</span>
        {children}
        <Link
          href="/how-to"
          className="py-2 underline-offset-4 hover:underline"
        >
          How to use it
        </Link>
        <span>
          NDI® is a registered trademark of Vizrt NDI AB.{" "}
          <a
            className="underline underline-offset-4"
            href="https://ndi.video"
            target="_blank"
            rel="noreferrer"
          >
            ndi.video
          </a>
        </span>
      </div>
    </footer>
  )
}
