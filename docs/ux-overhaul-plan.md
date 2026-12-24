# Down to Earth: UX overhaul plan

Scope: the Next controller (`controller/controller`), the projector page and the Electron main process.

## 1. What is actually broken today

Found while reading the code. These explain several of the reported problems, and some are worse than reported.

| Problem | Root cause | Evidence |
| --- | --- | --- |
| Title size never changes | `#title` has `transition: all 0.6s`. The text-fitting code reads the font size mid-transition, gets the old value and locks it inline. | Reproduced: set 6vh → 15vh, stays at 43px. With the transition off it goes to 108px. |
| Timer slider can't be dragged | The slider is controlled by `elapsedMs` with no `onValueChange`, so the thumb snaps back while dragging. | `page.tsx:1021` |
| Copy buttons copy nothing | The page is served over `http://<LAN IP>`, where `navigator.clipboard` does not exist. `?.` skips silently and the UI still says "copied". | `page.tsx:886` |
| URLs and QR go stale | The LAN IP is read once at startup. It can also pick a VPN adapter. | `main.js:249` |
| PIN asked on every refresh | The projector page never stores anything after unlocking. | `projector.js` |
| No alarm at time-up | The new controller never subscribes to "finished". The alarm sound setting does nothing, and "Test" plays a silent clip. | `page.tsx` has no `onFinished` call |
| Spoken milestones missing | The milestones field is saved but nothing in the new controller speaks them. | only `renderer.js` does |
| A quick timer can start the playlist | With auto-advance on, a non-playlist timer has index -1, so "next" is item 1. | `main.js:1146` |
| Notes don't follow auto-advance | The next item starts without setting its notes. | `main.js:1146` |
| **PIN is sent to anyone on the network** | On connect, before any PIN, the server sends the whole config, which includes the PIN. With the public tunnel on, that means the internet. | `main.js:312` |

The last row matters most. Remembered logins are pointless until it is fixed.

**Status, 24 December 2026.** `main` already had fixes for the PIN leak, PIN lockout, unlock for Get Attention, the alarm, spoken milestones and quick timers starting the playlist. Phases 0 and 1 cover the rest: title size, slider, copy buttons, notes on auto-advance and the device list. The table above describes the app as it was when this plan was written.

## 2. Design principles

1. **Change it, it saves.** No Apply or Save Settings buttons. Every change saves at once and confirms with a toast.
2. **Plain words.** No `vh`, `vw`, `px` or "wrap-up" in the interface.
3. **One home per setting.** Nothing appears on two tabs.
4. **See it before the audience does.** A live miniature of the projector sits beside every visual setting.
5. **Never fail silently.** Every action reports success or the reason it failed.

### New tab layout

| Tab | Holds |
| --- | --- |
| **Run** | Timer, slider, presets, Get Attention button, live messages |
| **Show** | Playlist builder, Start show, transition settings |
| **Screen** | Background, text sizes, colors, fonts, what is visible, warning colors |
| **Connect** | Projector window, NDI, QR codes and links, PIN, devices, tunnel |
| **Settings** | Sounds, voice, start delay, notifications, updates |

## 3. Phases

Each phase ships on its own and leaves the app working.

### Phase 0: Safety net
- Commit the updater and NDI work that is currently uncommitted, so the overhaul has a clean base.
- Move the timer logic out of `main.js` into `timer-engine.js` with an injectable clock, and test it.
- Add new main-process files to `build.files` in `package.json`, or packaged builds will crash.
- Add a config version and a migration, with a backup of the old config file.

### Phase 1: Fix what is broken
- Title size: remove `font-size` from the transitions and fit against the target size.
- Slider: keep a local value while dragging, seek on release, show a time bubble over the thumb. When idle, dragging sets the duration.
- Copy: use an Electron clipboard bridge in the app and a select-and-copy fallback in browsers. Say "copied" only on success.
- Remove the PIN and device list from anything sent to devices that have not unlocked. Lock out after 5 wrong PINs for 1 minute.
- Require unlock for the Get Attention command, which currently has no check.
- Restore alarm and spoken milestones. Fix the auto-advance and notes bugs.

### Phase 2: Feedback and time
**Notifications**
- One toast system with large, high-contrast success, warning and error styles.
- The server acknowledges each save, so "Saved" means it was saved. Typing is debounced to one toast.
- Position picker (six spots) and size, stored per device. Errors stay until dismissed.
- "Projector hidden" and "Lost connection" become full-width banners.

**Hours**
- Duration entry as `HH : MM : SS` fields that accept typing, arrows, and shortcuts such as `1h30m`, `90m` or `1:30:00`.
- Display switches to `H:MM:SS` above one hour and the digits resize to fit.
- Applies to the timer, presets, playlist items, slider and spoken milestones.

**Start delay**
- Off, 3, 5, 10 or custom seconds. A default, plus an override per playlist item.
- A new "starting" state: the projector counts 3, 2, 1 with an optional beep. It can be cancelled.

### Phase 3: Playlist, start to finish
Replace the dialog and the always-open form rows with a compact rundown.

```
 [ ▶ Start show ]                     5 items · 1h 25m · ends about 11:45
 ─────────────────────────────────────────────────────────────────────────
 + Add:  [ Worship 20m                                        ]  Enter ↵
 ─────────────────────────────────────────────────────────────────────────
 ⠿ 1  Worship                                        20:00    ▶   ⋯
 ⠿ 2  Announcements                                   5:00    ▶   ⋯
 ⠿ 3  Sermon                      ● running   32:10 / 45:00   ⏸   ⋯
```

- Quick add: type a name and time, press Enter. Paste several lines to add them all.
- Click a row to edit it in place: time, notes, warnings, delay. Drag to reorder.
- Duplicate and delete with Undo, in place of confirm dialogs.
- **Start show** runs from item 1. Each row keeps its own run button. Next and Previous stay in a sticky bar.
- Items get permanent ids, so reordering during a show does not jump to the wrong item.

### Phase 4: Transitions and Get Attention
**Show settings**
- Advance automatically: on or off.
- Time before the next item: 3 to 300 seconds (today it is fixed at 10).
- Time-up message: custom text, default "Time's up".
- Show next item's title: on or off.
- At the end of the show: closing message.

**Projector during a playlist**
- ~~"3 of 5" with a segmented rundown strip, plus an optional "Next: …" line.~~ Removed after testing: the projector shows no progress strip.

**Transition screen**, a three-act sequence that scales to whatever duration is set:
1. **Time's up.** The last digits burst into light, a shockwave ring crosses the screen and the message lands letter by letter.
2. **Up next.** The background shifts color, the next title rises through a mask with its length and position in the show, and a large ring drains around the countdown.
3. **Handover.** The final 3 seconds pulse, then the ring expands to fill the screen and opens onto the next timer.

Three themes (Cinematic, Bold, Minimal), a Preview button, and a reduced-motion version. The operator can skip or hold the transition.

**Get Attention** (the lightning button gets a settings menu)
- Area: timer only, whole screen, or notes only.
- Effect: shake, flash, pulse, zoom, color strobe or border glow.
- Strength, color, duration (1 to 30 seconds or until stopped), sound on or off.
- Save favorites as one-tap buttons. Strobe speed is capped at 3 flashes per second to avoid triggering seizures.

### Phase 5: Screen design
**Text size**
- A slider from 0 to 100 with Small, Medium, Large and Huge, plus "Fit automatically".
- Stored as a share of screen size, so it looks the same on every display. Old values are converted.

**Background**
- Solid color, gradient, image, looping video, or animation (aurora, particles, waves, starfield, soft bokeh).
- Dim and blur controls to keep the timer readable. Warning and overtime tints sit on top.
- Upload to a media folder on the host. Uploads require unlock, with type and size limits.
- Must work in the projector window, in remote browsers and over NDI.

**Alarm sounds**
- About 12, generated in the app so there are no licensing issues: pulse, chime, gong, bell, digital, marimba, school bell, air horn, soft piano, arpeggio, triple beep, siren.
- Custom sound upload, volume, repeat count, and a preview that plays the selected sound.
- Play on: this computer, the projector, or both. Remote browsers need one tap to allow sound.

### Phase 5b: Feedback from testing
- Restart button on every playlist item.
- No sound during the start countdown; hide the title, clock and bar while it runs.
- Much taller progress bar at the top of the slider.
- More background animations.
- Between items: drop the display toggles; choose whether the transition screen shows at all.
- Transition screen: the countdown is the main object, with no length or item count. More styles.
- Playlist items start with no delay unless one is set on the item.
- After the last item, controllers return to idle.

### Phase 6: Connect tab and remote access
```
 ┌ Controller ────────────┐   ┌ Projector ─────────────┐
 │        [ QR ]          │   │        [ QR ]          │
 │ http://192.168.1.101…  │   │ http://192.168.1.101…  │
 │ [Copy] [Open]          │   │ [Copy] [Open]          │
 └────────────────────────┘   └────────────────────────┘
   ● Reachable on Wi-Fi · checked just now · PIN 4821
```

- One shared card component for both, so nothing is repeated.
- Recheck network adapters every few seconds and push new links and QR codes to all screens.
- Prefer Wi-Fi or Ethernet over VPN. If there are several addresses, let the operator pick.
- Show "No network" instead of a dead `127.0.0.1` link. The app window itself loads from `127.0.0.1`.
- A self-check confirms the server answers on that address. It cannot detect a firewall or Wi-Fi client isolation, so the tab also lists those as things to check.

**Remembered login**
- After a correct PIN the device gets a random token, not the PIN, and unlocks itself on refresh.
- Choose how long: 1 hour, 8 hours, 1 day (default), 7 days, 30 days.
- Refreshing the PIN, blocking a device or "Sign out all devices" ends it.
- The app window loads from `127.0.0.1`, so it keeps working when the network changes.

### Phase 7: Responsive projector
- One layout engine that sizes every element against the screen box, replacing the fixed `vw` and pixel minimums.
- Nothing clips with hours, long titles, long notes and the clock all on.
- Checked at 320×568, 568×320, 768×1024, 1280×720, 1920×1080, 3440×1440 and 1080×1920, including rotation and notched phones.
- A "keep screen awake" request on phones. Browsers only offer this on secure or local addresses, so it works over the public tunnel but not over a plain Wi-Fi link.

## 4. Testing

- Unit tests: timer engine (hours, delay, pause, seek, auto-advance), config migration, login tokens, address selection.
- Screenshot checks of the projector at the sizes above.
- Manual checks automation cannot cover: a real phone on Wi-Fi, a second monitor, an NDI receiver, audible sound, changing networks, and a packaged build.

## 5. Decisions to confirm

| Decision | Recommendation |
| --- | --- |
| Old `renderer.html` controller | Freeze it. Keep it as a fallback with no new features, or delete it. |
| Order of work | Phases 0 and 1 first: they are small in scope and fix live-show risks. |
| Login length default | 1 day. |
| "Alerts" | Read as the on-screen notifications on the control screen. |
