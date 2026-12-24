import { DownloadSimple } from "@phosphor-icons/react/dist/ssr"
import Image from "next/image"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { version } from "@/lib/release"

const links = [
  ["Preview", "/#preview"],
  ["Features", "/#features"],
  ["How to", "/how-to"],
  ["Downloads", "/#downloads"],
  ["FAQ", "/#faq"],
] as const

function Logo({ size, alt }: { size: number; alt: string }) {
  return (
    <Image
      src="/brand/down-to-earth-logo.png"
      alt={alt}
      width={size}
      height={size}
      loading="eager"
      style={{ width: size, height: size }}
      className="rounded-md object-cover"
    />
  )
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <Logo size={36} alt="Down to Earth home" />
        </Link>
        <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          {links.map(([label, href]) => (
            <Link key={href} href={href} className="hover:text-foreground">
              {label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <Link href="/how-to" className="text-sm text-muted-foreground hover:text-foreground md:hidden">
            How to
          </Link>
          <Button asChild size="sm">
            <Link href="/#downloads">
              <DownloadSimple className="size-4" weight="bold" />
              Download
            </Link>
          </Button>
        </div>
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t py-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-6">
        <div className="flex items-center gap-3">
          <Logo size={32} alt="" />
          <span>Down to Earth {version}</span>
        </div>
        <div className="flex gap-4">
          {links.slice(1, 4).map(([label, href]) => (
            <Link key={href} href={href} className="hover:text-foreground">
              {label}
            </Link>
          ))}
        </div>
      </div>
      <p className="mx-auto mt-4 max-w-7xl px-4 text-xs text-muted-foreground lg:px-6">
        NDI® is a registered trademark of Vizrt NDI AB.{" "}
        <a className="underline" href="https://ndi.video" target="_blank" rel="noreferrer">
          ndi.video
        </a>
      </p>
    </footer>
  )
}
