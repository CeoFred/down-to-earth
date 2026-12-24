import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { nextVersion, version } from "@/lib/release"

export const metadata = {
  title: "How to use Down to Earth",
  description:
    "Step-by-step guides for Down to Earth: set up the projector, run timers and playlists, control from a phone, send messages, count down to a date and use NDI output.",
}

type Guide = {
  id: string
  title: string
  // The whole guide needs the version that is not released yet.
  next?: boolean
  intro: string
  steps: string[]
  tips?: string[]
}

const guides: Guide[] = [
  {
    id: "install",
    title: "Install and open",
    intro: "Down to Earth runs on the computer that drives the room display.",
    steps: [
      "Download the build for your computer from the Downloads section.",
      "On a Mac, unzip the file and open Down to Earth. On Windows, run the installer.",
      "If macOS blocks the app, open System Settings, Privacy & Security, and choose Open Anyway. If Windows SmartScreen warns you, choose More info, then Run anyway.",
    ],
  },
  {
    id: "projector",
    title: "Set up the projector",
    intro: "The projector window is what the audience sees.",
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
    steps: [
      "Open the Playlist tab.",
      "Type a name and a time for each item, then press Enter.",
      "Put the items in order and add notes for the ones that need them.",
      "Start the show, then move through it with the previous and next controls.",
    ],
    tips: [
      "Turn on Auto-advance playlist on Settings to move on without pressing anything.",
      `From ${nextVersion} you can paste a whole list, one item per line, and choose what the audience sees between items.`,
    ],
  },
  {
    id: "messages",
    title: "Send notes and messages",
    intro: "Cue the person on stage without speaking.",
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
    steps: [
      "On Settings, set Yellow warning seconds and Red warning seconds.",
      "Turn on Flash on red or Flash in overtime if you want the screen to flash.",
      "Choose the alarm sound that plays when time is up.",
      "List Milestones, such as 10m, 5m, 60s, for spoken or sounded reminders on the way down.",
    ],
    tips: ["TTS announcements and Read playlist titles have the computer speak."],
  },
  {
    id: "remote",
    title: "Control from a phone or another computer",
    intro: "Operators can join from any browser on the same network.",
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
      `In ${version}, the links are on the Output tab and there are no QR codes.`,
    ],
  },
  {
    id: "event-countdown",
    title: "Count down to a date",
    next: true,
    intro: "For Christmas, New Year or any set moment. It runs on its own, beside the main timer.",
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
    next: true,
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
    <div className="min-h-svh bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight">How to use Down to Earth</h1>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            These guides describe version {nextVersion}. The current download is {version}, so some tabs and buttons differ,
            and guides marked “Coming in {nextVersion}” do not apply to it yet.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[240px_1fr]">
          <nav aria-label="Guides" className="lg:sticky lg:top-24 lg:self-start">
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground lg:grid">
              {guides.map((guide) => (
                <li key={guide.id}>
                  <a href={`#${guide.id}`} className="hover:text-foreground">
                    {guide.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="grid max-w-3xl gap-4">
            {guides.map((guide) => (
              <section key={guide.id} id={guide.id} className="scroll-mt-20 rounded-lg border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl font-semibold tracking-tight">{guide.title}</h2>
                  {guide.next && (
                    <span className="rounded border border-[#8b6b2f]/40 px-2 text-xs leading-6 font-medium text-[#8b6b2f]">
                      Coming in {nextVersion}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{guide.intro}</p>
                <ol className="mt-4 grid list-decimal gap-2 pl-5 text-sm leading-6">
                  {guide.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {guide.tips && (
                  <ul className="mt-4 grid gap-2 border-t pt-4 text-sm leading-6 text-muted-foreground">
                    {guide.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
