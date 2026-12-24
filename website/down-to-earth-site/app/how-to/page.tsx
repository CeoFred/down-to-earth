import Image, { type ImageProps } from "next/image"

import { Ground } from "@/components/scenery"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { version } from "@/lib/release"

export const metadata = {
  title: "How to use Down to Earth",
  description:
    "Step-by-step guides for Down to Earth: set up the projector, run timers and playlists, control from a phone, send messages, count down to a date and use NDI output.",
}

type Guide = {
  id: string
  title: string
  intro: string
  steps: string[]
  tips?: string[]
  image?: Pick<ImageProps, "alt" | "width" | "height"> & {
    src: string
    phone?: boolean
  }
}

const screen = { width: 1800, height: 1220 }
const stage = { width: 1920, height: 804 }

const guides: Guide[] = [
  {
    id: "install",
    title: "Install and open",
    intro: "Down to Earth runs on the computer that drives the room display.",
    steps: [
      "Download the build for your computer from the home page.",
      "On a Mac, open the disk image and drag Down to Earth to Applications. On Windows, run the installer.",
      "If macOS blocks the app, open System Settings, Privacy & Security, and choose Open Anyway. If Windows SmartScreen warns you, choose More info, then Run anyway.",
    ],
  },
  {
    id: "projector",
    title: "Set up the projector",
    intro: "The projector window is what the audience sees.",
    image: {
      ...stage,
      src: "/product/projector.webp",
      alt: "The projector screen: Talk, 18 minutes 25 seconds left, with the time of day and a progress bar",
    },
    steps: [
      "Connect the second screen or projector before the show.",
      "Open the Settings tab and find Projector and NDI.",
      "Pick the screen under Display, then press Open.",
      "Press Fullscreen if it is not already full screen. Use Bring to front if another window covers it.",
    ],
    tips: [
      "On Settings, What is on screen turns the timer, clock, title, notes and progress bar on or off.",
      "The Appearance tab sets the size, colour and font of each. Focus mode shows just one of them.",
    ],
  },
  {
    id: "timer",
    title: "Run a timer",
    intro: "For a single talk, song or segment.",
    image: {
      ...screen,
      src: "/product/timer.webp",
      alt: "The Timer tab with the time slider, duration, title, Restart, Pause, Reset and quick presets",
    },
    steps: [
      "Open the Timer tab.",
      "Set the duration, or press one of the quick presets.",
      "Type a title if you want one on screen.",
      "Press Start. Pause, Resume and Reset are beside it.",
    ],
    tips: [
      "Press Save above the presets to keep the current duration as a preset.",
      "When time runs out the timer counts overtime until you reset it or start another.",
    ],
  },
  {
    id: "playlist",
    title: "Run a playlist",
    intro: "For a whole programme, item by item.",
    image: {
      ...screen,
      src: "/product/playlist.webp",
      alt: "The Playlist tab with five items and Talk running",
    },
    steps: [
      "Open the Playlist tab.",
      "Type a name and a time for each item, then press Enter.",
      "Put the items in order and add notes for the ones that need them.",
      "Start the show, then move through it with the previous and next controls.",
    ],
    tips: [
      "Turn on Auto-advance playlist on Settings to move on without pressing anything.",
      "You can paste a whole list, one item per line, and choose what the audience sees between items.",
    ],
  },
  {
    id: "messages",
    title: "Send notes and messages",
    intro: "Cue the person on stage without speaking.",
    image: {
      ...screen,
      src: "/product/messages.webp",
      alt: "The Messages tab with a production note typed in and the Message Library beside it",
    },
    steps: [
      "Open the Messages tab.",
      "Type in Production Notes to show a cue on the projector. Clear Notes removes it.",
      "Save lines you use often in the Message Library.",
      "Show a saved message when you need it, and press Hide Active Message to take it down.",
    ],
  },
  {
    id: "warnings",
    title: "Warnings and sounds",
    intro: "Let the display and speakers tell people time is running out.",
    image: {
      ...stage,
      src: "/product/projector-red.webp",
      alt: "The projector screen in its red warning, with 43 seconds left and a message to wrap up",
    },
    steps: [
      "On Settings, set Yellow warning seconds and Red warning seconds.",
      "Turn on Flash on red or Flash in overtime if you want the screen to flash.",
      "Choose the alarm sound that plays when time is up.",
      "List Milestones, such as 10m, 5m, 60s, for spoken or sounded reminders on the way down.",
    ],
    tips: [
      "TTS announcements and Read playlist titles have the computer speak.",
    ],
  },
  {
    id: "remote",
    title: "Control from a phone or another computer",
    intro: "Operators can join from any browser on the same network.",
    image: {
      width: 780,
      height: 1600,
      phone: true,
      src: "/product/phone.webp",
      alt: "The controller open on a phone",
    },
    steps: [
      "Put the other device on the same Wi-Fi as the production computer.",
      "Open the Connect tab and scan or copy the Controller link.",
      "Enter the PIN shown on the host computer.",
      "To show the projector on another device, use the Projector link.",
    ],
    tips: [
      "Require PIN for controllers and for projectors can each be turned on or off.",
      "Remote Devices lists who is connected, and lets you block anyone.",
      "Go Global makes a public link for people outside your network. Anyone with the link and the PIN can reach it, so turn it off when you are done.",
    ],
  },
  {
    id: "event-countdown",
    title: "Count down to a date",
    intro:
      "For Christmas, New Year or any set moment. It runs on its own, beside the main timer.",
    image: {
      ...screen,
      src: "/product/countdown.webp",
      alt: "The Countdown tab with a New Year countdown live",
    },
    steps: [
      "Open the Countdown tab and press Add.",
      "Name it, then pick the date and the hours, minutes and seconds. Past moments are refused.",
      "Type the Words, such as until Christmas, and choose whether they go above or below the numbers.",
      "Under At zero, keep 00:00 or choose Text, Picture or Video. A video can play again and again, or once and then show a black screen, a text or its last frame.",
      "Press Go live.",
      "Under Countdown screen, pick a display and press Open.",
    ],
    tips: [
      "The countdown needs a different display from the main projector.",
      "A live countdown comes back after the app restarts.",
      "Video sound plays from the countdown window only.",
    ],
  },
  {
    id: "ndi",
    title: "Send to a vision mixer or stream with NDI®",
    intro: "Picks up the picture over the network, with no capture card.",
    steps: [
      "Put the receiving computer on the same network.",
      "For the main timer, open Settings and turn on NDI output.",
      "For the event countdown, turn on its NDI output on the Countdown tab. It is a separate source.",
      "In your mixer or streaming software, add an NDI source and choose Down to Earth or Down to Earth Countdown.",
    ],
    tips: ["NDI output carries no sound."],
  },
]

export default function HowToPage() {
  return (
    <>
      <SiteHeader />
      <main className="bg-cream text-ink">
        <div className="relative overflow-hidden bg-linear-to-b from-[#f6cf7a] to-[#ef9a4d]">
          <Ground className="absolute inset-x-0 bottom-0 h-[260px] w-full overflow-visible sm:h-[340px]" />
          <div className="relative mx-auto max-w-[1200px] px-5 pt-14 pb-[max(270px,calc(30vw+1rem))] sm:pt-16">
            <h1 className="title">How to use Down to Earth</h1>
            <p className="mt-4 text-xl">
              Guides for version {version}, from first install to going live.
            </p>
          </div>
        </div>

        <div className="mx-auto grid max-w-[1200px] gap-x-14 gap-y-10 px-5 py-14 lg:grid-cols-[250px_minmax(0,1fr)]">
          <nav
            aria-label="Guides"
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <ul className="flex flex-wrap gap-2 text-base lg:grid lg:gap-0">
              {guides.map((guide) => (
                <li key={guide.id}>
                  <a
                    href={`#${guide.id}`}
                    className="block rounded-lg bg-[#e6d8b9] px-3 py-2.5 font-medium hover:bg-[#d9c7a0] lg:bg-transparent"
                  >
                    {guide.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="grid gap-20">
            {guides.map(({ id, title, intro, steps, tips, image }) => (
              <section key={id} id={id} className="scroll-mt-24">
                <h2 className="text-[clamp(1.75rem,3.4vw,2.5rem)] leading-tight font-bold tracking-[-0.015em]">
                  {title}
                </h2>
                <p className="mt-2 text-xl">{intro}</p>
                {image && !image.phone && <Shot {...image} />}
                <div
                  className={
                    image?.phone
                      ? "mt-7 grid gap-10 sm:grid-cols-[minmax(0,1fr)_230px]"
                      : "mt-7"
                  }
                >
                  <div>
                    <ol className="grid max-w-[40em] gap-4">
                      {steps.map((step, index) => (
                        <li key={step} className="flex gap-4">
                          <span
                            aria-hidden="true"
                            className="flex size-9 flex-none items-center justify-center rounded-full bg-grass font-semibold text-white"
                          >
                            {index + 1}
                          </span>
                          <span className="pt-1">{step}</span>
                        </li>
                      ))}
                    </ol>
                    {tips && (
                      <div className="mt-7 max-w-[42em] rounded-2xl bg-[#e6d8b9] px-6 py-5">
                        <h3 className="font-semibold">Good to know</h3>
                        <ul className="mt-2 grid list-disc gap-2 pl-5 marker:text-grass">
                          {tips.map((tip) => (
                            <li key={tip}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  {image?.phone && <Shot {...image} />}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}

function Shot({ src, alt, width, height, phone }: NonNullable<Guide["image"]>) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={
        phone
          ? "h-auto w-[230px] self-start rounded-[28px]"
          : "mt-6 h-auto w-full rounded-2xl"
      }
    />
  )
}
