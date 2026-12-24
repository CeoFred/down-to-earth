# Event countdown: design

Status: all five steps of the build order are built, 24 December 2026. Not yet checked on a real second display.

## Goal

A second countdown that runs towards a date and time (Christmas, New Year), independent of the main timer, on its own screen and its own NDI source. When it reaches zero it shows text, a picture or a video.

**Not in version 1:** recurring events, more than one countdown live at once, sound over NDI, a time zone picker, control from the `renderer.html` fallback screen.

## What the operator sees

A new **Countdown** tab in the controller.

| Section | Holds |
| --- | --- |
| Saved countdowns | List with add, edit, delete and **Go live**. One is live at a time. |
| When | A calendar and an hours, minutes and seconds picker. Past moments cannot be chosen. |
| Words | A label, placed above or below the numbers. |
| Look | Background, font, colors and text sizes, separate from the main timer's. |
| At zero | What to show (below). |
| Output | Display to use, open and close, NDI on and off, receiver count. |

### Number format

Leading units are dropped as they reach zero:

| Time left | Shows |
| --- | --- |
| 7 days or so | `7d 01:11:09` |
| Under a day | `01:11:09` |
| Under an hour | `11:09` |

### At zero

| Content | Then |
| --- | --- |
| Text | Stays up. |
| Picture, with optional text | Stays up. |
| Video that loops | Plays until stopped. |
| Video that plays once | Black screen, a text, or its last frame. |

Pictures and videos use the existing upload store (images up to 20 MB, MP4 or WebM up to 300 MB).

## Behaviour

- **Time zone:** the target is a wall-clock time on the host computer. A remote controller in another zone sees and sets host time.
- **Past times:** rejected by the picker and again by the app, because a remote device's clock may be wrong.
- **Clock changes:** time left is always worked out from the computer's clock, so sleep or a late start does not cause drift. If the clock is wrong, the countdown is wrong.
- **Restart:** the live countdown is saved and resumes. If its moment passed while the app was closed, it opens on the at-zero content.
- **Editing while live:** changes apply at once. Moving the target into the future leaves the at-zero content and counts down again.
- **Stop:** takes the countdown off air; its output shows black.
- **No pause or reset:** the moment is fixed.

## Outputs

| | Main timer (today) | Event countdown (new) |
| --- | --- | --- |
| Page | `projector.html` | `countdown.html` |
| Display window | one | one, separate |
| NDI source | `Down to Earth` | `Down to Earth Countdown` |
| Remote viewer | `/projector` | `/countdown` |

- Either output can run as a window, NDI, or both.
- The two windows cannot share a display. The app refuses and says which output holds it.
- The countdown window never opens by itself on a first run, so the main projector keeps its current behaviour.
- If its display is unplugged, the window closes and the controller says so. It does not move onto the main projector's display.

## Code changes

| File | Change |
| --- | --- |
| `event-countdown.js` (new) | Target checks, time left, phase (`idle`, `counting`, `finished`). No Electron, injectable clock, like `timer-engine.js`. |
| `output-window.js` (new) | The window logic now in `main.js` (open, pin, keep on screen, status), usable twice. |
| `countdown.html`, `countdown.js` (new) | The output page. Reuses `projector-background.js`. |
| `ndi.js` | Take source name, page and session partition as arguments. |
| `main.js`, `preload.js` | Wire up both outputs and add the `event:*` commands for the app and remote controllers. |
| `controller/controller` | The Countdown tab. |
| `package.json` | Add new files to `build.files` and new tests to the `test` script. |

**Saved data:** `settings.eventCountdown` holds `items`, `liveId`, `displayId` and `ndiEnabled`. The existing defaults merge covers old config files.

**Access:** changing anything needs an unlocked controller. The `/countdown` viewer follows the projector's PIN setting. Devices that have not unlocked receive only the live countdown, not the saved list.

## Risks

| Risk | Handling |
| --- | --- |
| Two 1080p30 NDI streams may overload the computer. Measured on the development computer only (below). | Repeat on the show computer. Fall back to a lower frame rate for the countdown. |
| NDI carries no sound, so an at-zero video is silent there. | State it in the tab. Sound plays only from the display window. |
| Moving the window logic could break the main projector, which the tests do not cover. | Do it as its own step and check by hand: open, change display, fullscreen, unplug. |

### NDI load, measured

Apple M4 Pro (14 cores), a local receiver on each stream, 30 seconds per run. CPU is the app's processes only, as a percentage of **one** core.

| Page content | One stream | Two streams |
| --- | --- | --- |
| Timer on a plain background | 37% | 61% |
| Timer on an animated background | 38% | 70% |

Every stream held 30 frames a second. Not measured: video backgrounds, display windows open at the same time, a receiver on another computer, and any other computer.

## Build order

1. Make `ndi.js` and the window logic reusable. No visible change. Measure two NDI streams.
2. Countdown engine and tests.
3. Output page, window and NDI source.
4. Countdown tab.
5. At-zero content.

## Questions for you

1. Does the number format above suit you? Your example `01:11` could mean hours and minutes only.
2. Should the at-zero video have sound on the display window? Assumed: yes.
3. Is it right that the two outputs can never share a display?
4. Do you need this for Christmas tonight? If so, the cut is: countdown, label and one display window, without NDI or at-zero media.
