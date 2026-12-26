# Guess ?

A party game for a living room, classroom or office: **two teams race the clock to name a blurry picture
before a robot vacuum cleans it up.**

## Overview

Each round shows a famous **person** (Bollywood and Hollywood stars, and Indian and American leaders,
sports and music icons), a **place** (landmarks in India and the USA), or a **movie**
(Bollywood, South Indian and Hollywood posters). Everything comes from India or the USA. The picture starts out very blurry in the center of the screen. A Roborock-style
robot wanders across it like a Roomba and cleans the blur away, revealing the real photo. The more
that's revealed, the fewer points the answer is worth, so teams have to shout early to score big.

- **Two teams** (of two or more players), one **120-second** shared clock, as many rounds as fit.
- A **host** runs the game from a phone: it shows the answer on an index card, and has buttons to
  award the point to Team 1 or Team 2, skip, or pause.
- The main screen is built for a **12-foot viewing distance**: huge timer, scores and picture.
- Runs **locally** on your laptop. Nothing is hosted, and no accounts or API keys are needed.

![Gameplay](docs/gameplay.png)

| Lobby: host scans the QR code | Answer revealed after a correct guess |
|---|---|
| ![Lobby](docs/lobby.png) | ![Reveal](docs/reveal.png) |

**Host's phone** (answer on an index card, tap the team that got it right):

<img src="docs/host.png" alt="Host controller" width="280">

**New here? See the [User Guide](USER_GUIDE.md)** for step-by-step install, how to play, and troubleshooting.

## Scoring

| Revealed | Points |
|---|---|
| under ⅓ | 6 |
| under ⅔ | 3 |
| ⅔ or more | 1 |

## Run

```bash
(cd web && npm install && npm run build)   # one-time: builds the UI into dist/
python3 download_images.py     # one-time: downloads 240 images from Wikipedia (needs internet)
python3 server.py              # then play offline on your LAN
```

1. Open **http://localhost:8080/** on the big screen (press `F` for fullscreen; click once to enable sound).
2. The host scans the **QR code** with a phone on the same Wi-Fi. The phone shows the answer on an
   index card and has buttons: **Team ✔** (awards the current points), **Skip**, **Pause**.
3. Tap **START GAME** (phone or TV): 3-2-1 countdown, start fanfare, 120 s clock.

Keyboard on the TV laptop: `Space` start/pause · `1` / `2` team correct · `S` skip · `R` reset · `F` fullscreen.

## Refreshing images

```bash
python3 download_images.py --refresh   # wipe + draw a NEW random set from catalog.txt (~350 India/USA entries)
python3 download_images.py --update    # keep current images, top up with new ones
python3 download_images.py --count 300 # change how many to keep
```

`catalog.txt` is the pool (`wikipedia_title | answer | hint`, grouped under `[person]`, `[place]`,
`[movie]`) — add your own lines. The game remembers which images it already used (per browser) and
avoids repeats until the pool is exhausted.

Notes: the host phone must reach the laptop (guest/corporate Wi-Fi often blocks this; a phone
hotspot works). Use `python3 server.py --port 9000` for another port. Images come from Wikipedia /
Wikimedia (including non-free film posters) — for private, local play.

## UI stack

The UI lives in `web/` (Vite + React). Motion comes from GSAP, Lenis (host page scrolling) and
[React Bits](https://reactbits.dev) components in `web/src/rb/` (Aurora, GradientText, StarBorder, CountUp,
BlurText, ShinyText). `npm run build` writes to `dist/`, which `server.py` serves. For live editing run
`python3 server.py` plus `cd web && npm run dev`.
