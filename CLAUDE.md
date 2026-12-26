# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Guess ?" is a local LAN party game: two teams name a blurry picture while a robot-vacuum sprite wipes the blur away. A big-screen **display** page runs the game; a phone **host** page controls it. There are no tests or linter.

## Commands

```
cd web && npm install && npm run build   # builds the UI into dist/ (required; dist/ is gitignored)
python3 download_images.py               # one-time: fetches images into images/ (gitignored) from catalog.txt (India/USA only)
python3 server.py [--port 8080]          # serves dist/ + images/ + the /api endpoints
cd web && npm run dev                    # Vite dev server; proxies /api and /images to localhost:8080, so server.py must be running
```

`server.py` serves `dist/`, so after editing anything in `web/` you must rebuild (or use `npm run dev`) to see it.

## Architecture

- **`server.py`** is a stdlib-only Python server. It is a dumb relay with no game logic, and live updates use Server-Sent Events. The display POSTs its full state snapshot to `/api/state` every 250ms, and the host POSTs commands to `/api/cmd`. The server fans those out over two SSE streams, `GET /api/events?role=display` (commands with monotonic ids, plus a `host` presence event) and `GET /api/events?role=host` (state snapshots, re-sent every second as a heartbeat with a fresh `_age`). Everything is guarded by one `threading.Condition`, and socket writes happen outside it. "Host connected" means an open host stream, and display liveness is `_age < 4`. `EventSource` reconnects send `Last-Event-ID`, so commands sent during a blip are replayed. `/images/manifest.json` lists the images.
- **Display (`web/src/display/`)**: `engine.js` owns the entire game: clock, phases (`lobby → countdown → playing → interlude → ended`), scoring, image queue, and the host link. `App.jsx` is only presentation. The two communicate through a store (`web/src/lib/store.js`). The engine calls `ui.set(...)` and React reads it with `ui.use()`.
- **Hot-path split**: per-frame visuals (the `#sharp` canvas reveal, `#robot` position, `#timebar` and `#meter` widths) are written directly to the DOM by the engine using `document.querySelector`. They must never become React state. The `Stage` component is `memo`'d with no props so React never touches those elements. Everything else (scores, timer text, overlays, banner) goes through the store.
- **Do not use `React.StrictMode`**: `engine.init()` registers intervals, listeners and a rAF loop, and `App` mounts it once in an effect.
- **Host (`web/src/host/Host.jsx`)**: a pure render client of the host SSE stream (treated as disconnected on stream error or 4s of silence). It sends commands with `fetch('/api/cmd')`. The command names (`start`, `correctA`, `correctB`, `skip`, `pause`, `reset`, `names`) are handled in `engine.js` `command()`.
- **`web/src/lib/cleaner.js`** is the robot movement and reveal logic with no DOM access. **`sound.js`** is WebAudio-synthesized, with no audio files.
- **Two Vite entries** (`index.html` for the display, `host.html` for the host), configured in `web/vite.config.js`. `server.py` maps `/` to `index.html` and `/host` to `host.html`.

## Animation libraries

- **`web/src/rb/`** holds React Bits components fetched from the registry (`https://reactbits.dev/r/<Name>-JS-CSS.json`). Don't hand-write or edit them from memory. Refetch them, and read each file's own props first, since the API differs from older versions (for example, `CountUp` has `mode: 'count' | 'roll'`).
- **GSAP** drives overlay and score animation. Use `gsap.context` and revert it on unmount.
- **Lenis** is used on the host page only (`web/src/lib/smooth.js`). It is driven by `gsap.ticker` with `autoRaf: false`, so there is exactly one frame driver. The display page does not scroll, so it doesn't use it.
- Aurora is paused while `ui.overlay === null` (during play) to protect the game clock.
