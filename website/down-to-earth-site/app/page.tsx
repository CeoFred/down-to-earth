import Image from "next/image"
import Link from "next/link"

import { DescentHeader } from "@/components/descent-header"
import { FaqItem } from "@/components/faq-item"
import { PlayableTimer } from "@/components/playable-timer"
import { Clouds, Ground, Lander, Orbit } from "@/components/scenery"
import { SiteFooter } from "@/components/site-chrome"
import { downloads, version } from "@/lib/release"

// data-seconds is the time on the header clock when a section reaches the top.

const warnings = [
  {
    mark: "01:00",
    title: "Yellow warning",
    text: "Set it to any number of seconds. The screen changes colour, and nobody has to wave from the back.",
  },
  {
    mark: "00:30",
    title: "Red warning",
    text: "Add a flash if the speaker tends to miss it. Milestones can be sounded or spoken aloud.",
  },
  {
    mark: "Wrap up",
    title: "A quiet word",
    text: "Send a note to the stage screen, or pick one from your saved messages.",
  },
]

const builds = [
  {
    ...downloads.mac,
    title: "Download for macOS",
    summary: "Apple Silicon and Intel",
  },
  {
    ...downloads.windows,
    title: "Download for Windows",
    summary: "64-bit installer",
  },
]

export default function Page() {
  return (
    <>
      <DescentHeader />
      <main>
        <section
          data-seconds="600"
          className="relative overflow-hidden bg-linear-to-b from-space to-[#0e1a45] text-white sm:min-h-[max(860px,60vw)]"
        >
          <Orbit className="absolute inset-0 size-full" />
          <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-start justify-between gap-8 px-5 pt-[clamp(3rem,7vw,5.5rem)] pb-14">
            <div className="max-w-[700px] flex-[1_1_520px]">
              <h1 className="text-[clamp(2.75rem,7vw,5.75rem)] leading-none font-bold tracking-[-0.025em] text-balance">
                Bring every talk in to land
              </h1>
              <p className="mt-6 max-w-[34em] text-xl text-[#dbe4ff]">
                Down to Earth is a countdown timer for stages. The room sees one
                clear clock. You run it from the desk, or from the phone in your
                hand.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={downloads.mac.href}
                  className="rounded-xl bg-cream px-6 py-3.5 font-semibold text-ink hover:bg-white"
                >
                  Download for macOS
                </a>
                <a
                  href={downloads.windows.href}
                  className="rounded-xl bg-[#1b2a62] px-6 py-3.5 font-semibold hover:bg-[#27397c]"
                >
                  Download for Windows
                </a>
              </div>
              <p className="mt-5 text-base text-[#dbe4ff]">
                Ten minutes on the clock. Scroll to spend them.
              </p>
            </div>
            <Lander className="sway mx-auto w-[min(260px,56vw)] flex-none" />
          </div>
        </section>

        <section
          id="try"
          data-seconds="480"
          className="relative overflow-hidden bg-linear-to-b from-[#1f4c8f] to-[#2a62a8] px-5 py-[clamp(5.5rem,8vw,7rem)] text-white"
        >
          <PlayableTimer />
        </section>

        <section
          data-seconds="300"
          className="overflow-hidden bg-linear-to-b from-[#2a62a8] to-[#3a76b8] px-5 py-[clamp(5rem,8vw,7rem)] text-white"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] items-end gap-x-14 gap-y-5">
              <h2 className="title">
                From up here you can see the whole programme
              </h2>
              <p className="text-xl">
                Paste your running order, one item per line. Drag to reorder it
                and give items their own notes. Then let it advance by itself,
                or move on by hand.
              </p>
            </div>
            <Image
              src="/product/playlist.webp"
              alt="The Playlist tab with five items. Talk is running with 18 minutes 23 seconds left, and Questions is next."
              width={1800}
              height={1220}
              className="mt-12 h-auto w-full rounded-2xl shadow-[20px_28px_0_rgba(7,11,28,0.28)]"
            />
            <p className="mt-12 max-w-[42em]">
              Between items the room gets a transition screen, and a closing
              message at the end of the show.
            </p>
          </div>
        </section>

        <section
          data-seconds="160"
          className="relative overflow-hidden bg-linear-to-b from-[#3a76b8] via-[#8fc4ea] via-35% to-[#a9d3f2] px-5 py-[clamp(5rem,9vw,8rem)] text-[#0b1c3a]"
        >
          <Clouds className="drift absolute inset-0 size-full" />
          <div className="relative mx-auto grid max-w-[1200px] grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] items-center gap-14">
            <div className="mx-auto w-[300px] max-w-full rounded-[46px] bg-ink p-3 shadow-[18px_26px_0_rgba(11,28,58,0.22)]">
              <Image
                src="/product/phone.webp"
                alt="The controller on a phone, with the timer running at 18 minutes 10 seconds"
                width={780}
                height={1600}
                className="h-auto w-full rounded-[34px]"
              />
            </div>
            <div>
              <h2 className="title">Leave the desk. Keep the controls.</h2>
              <p className="mt-5 text-xl">
                Scan a QR code and any phone, tablet or browser on the Wi-Fi
                becomes a controller. A PIN keeps everyone else out, and you can
                block a device at any time.
              </p>
              <p className="mt-4">
                The timer needs no internet. Only the optional public link does,
                for operators outside your network.
              </p>
            </div>
          </div>
        </section>

        <section
          data-seconds="60"
          className="overflow-hidden bg-linear-to-b from-[#a9d3f2] via-[#f6cf7a] via-40% to-[#ef9a4d] px-5 py-[clamp(5.5rem,9vw,8rem)] text-[#2a1604]"
        >
          <div className="mx-auto max-w-[1200px]">
            <h2 className="title max-w-[15em]">
              One minute out, the light changes
            </h2>
            <Image
              src="/product/projector-red.webp"
              alt="The projector screen in its red warning. Talk, 43 seconds left, and the message: Two more questions, then wrap up."
              width={1920}
              height={804}
              className="mt-10 h-auto w-full rounded-2xl"
            />
            <div className="mt-12 grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-10">
              {warnings.map(({ mark, title, text }) => (
                <div key={mark}>
                  <p className="text-6xl leading-none font-bold tabular-nums">
                    {mark}
                  </p>
                  <h3 className="mt-4 text-2xl font-semibold">{title}</h3>
                  <p className="mt-1">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="downloads"
          data-seconds="0"
          className="overflow-hidden bg-linear-to-b from-[#ef9a4d] to-[#c9502f] text-white"
        >
          <Ground className="block h-[clamp(320px,44vw,620px)] w-full" />
          <div className="bg-grass px-5 pt-6 pb-[clamp(4rem,9vw,7rem)]">
            <div className="mx-auto max-w-[1200px]">
              <h2 className="text-[clamp(2.75rem,6vw,5rem)] leading-none font-bold tracking-[-0.025em]">
                Touchdown
              </h2>
              <p className="mt-4 max-w-[32em] text-xl">
                Install version {version}, open the projector window on the
                second screen, and press Start.
              </p>
              <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] gap-4">
                {builds.map(({ title, summary, size, href }) => (
                  <a
                    key={href}
                    href={href}
                    className="rounded-2xl bg-cream px-7 py-6 text-ink hover:bg-white"
                  >
                    <strong className="block text-[1.75rem] leading-tight font-bold">
                      {title}
                    </strong>
                    {summary}, {size}
                  </a>
                ))}
              </div>
              <p className="mt-5 max-w-[46em]">
                The build is not signed yet, so your computer may warn you. On
                Windows choose More info, then Run anyway. On macOS allow it
                under System Settings, Privacy &amp; Security.
              </p>
              <Link
                href="/how-to"
                className="mt-6 inline-block rounded-xl bg-[#2f3d1c] px-6 py-3.5 font-semibold hover:bg-[#26321a]"
              >
                Read the how-to guides
              </Link>
            </div>
          </div>
        </section>

        <section
          id="faq"
          data-seconds="-90"
          className="bg-linear-to-b from-[#5a3b22] to-bedrock px-5 pt-[clamp(5rem,8vw,7rem)] pb-16 text-white"
        >
          <div className="mx-auto grid max-w-[1200px] grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] gap-14">
            <div>
              <h2 className="title">You&apos;re in overtime</h2>
              <p className="mt-5 text-xl">
                So the clock turns red and counts up, the way it does on stage.
                While you&apos;re down here:
              </p>
              <ul className="mt-5 grid gap-3.5">
                <li>
                  <strong>Event countdown.</strong> Count to a date such as New
                  Year on its own screen, then show text, a picture or a video.
                </li>
                <li>
                  <strong>NDI® output.</strong> Send the clock to a vision mixer
                  or streaming software over the network.
                </li>
                <li>
                  <strong>Your look.</strong> Change size, colour, font and
                  background, and hide what you don&apos;t need.
                </li>
              </ul>
            </div>
            <div>
              <FaqItem question="Does the projector need internet?">
                No. The projector and controllers run on the host computer and
                your local network. Only public link sharing needs internet.
              </FaqItem>
              <FaqItem question="Can several people control the timer?">
                Yes. They can join from phones, tablets and browsers. You can
                require a PIN and block any device.
              </FaqItem>
              <FaqItem question="What should Mac users download?">
                The universal build. It runs on Apple Silicon and Intel Macs.
                Open the disk image and drag the app to Applications.
              </FaqItem>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter>
        <a href="#" className="py-2 underline-offset-4 hover:underline">
          Back to orbit
        </a>
      </SiteFooter>
    </>
  )
}
