# Guess ? — User Guide

How to install the game on your own computer and how to play it.

## What you need

| | |
|---|---|
| **A laptop** (macOS, Linux or Windows) | Runs the game. Connect it to a TV or projector for the big screen. |
| **A phone** | The host's controller. It must be on the **same Wi-Fi** as the laptop. |
| **Python 3.8+** | Runs the game server. It uses only the standard library, so there is nothing to `pip install`. |
| **Node.js 20.19+ (or 22.12+)** | Used once to build the screen UI. Download it from [nodejs.org](https://nodejs.org). |
| **Internet, once** | To install the build tools and download the pictures. After that the game runs fully offline on your LAN. |

Check what you have:

```bash
python3 --version
node --version
```

## Install

Run these in a terminal, from the folder where you want the game.

```bash
git clone https://github.com/jigsheth57/guess.git
cd guess

# 1. Build the screen UI (one time, and again after any change to web/)
cd web && npm install && npm run build && cd ..

# 2. Download the pictures (one time, needs internet, takes a few minutes)
python3 download_images.py
```

Step 2 fetches 240 pictures of famous people, places and movie posters from **India and the USA** from
Wikipedia and stores them in `images/`. Wikipedia sometimes slows the download down (you may see "HTTP 429,
waiting…"). That is normal, so just let it finish.

### Start the game

```bash
python3 server.py
```

The terminal prints two addresses:

```
Display (open on the big screen):  http://localhost:8080/
Host controller (phone, same Wi-Fi): http://192.168.x.x:8080/host
```

Use another port with `python3 server.py --port 9000`. Stop the game with `Ctrl+C`.

## Set up the room

1. **Big screen:** open `http://localhost:8080/` in a browser on the laptop (Chrome, Edge, Safari or Firefox).
   Press **`F`** for fullscreen. **Click the screen once** so the browser allows sound.
2. **Host phone:** point the camera at the **QR code** on the lobby screen and open the link. The lobby
   changes from "Waiting for host…" to "✅ Host connected". You can also type the `/host` address by hand.
3. **Teams:** split the players into two teams. On the host phone, type the team names, for example
   "Team 1" and "Team 2". The names show on the big screen.
4. Seat everyone where they can see the screen. The picture and the big score numbers are readable from across a room.

## How to play

**Goal:** be the first team to name the blurry picture, and win the most points over the 120-second game.

1. The host taps **START GAME** on the phone, or presses `Space` on the laptop. A **3, 2, 1, GO!** countdown starts a shared **120-second** clock.
2. A very blurry picture appears. A robot vacuum wanders across it and **cleans the blur away**, slowly
   revealing the real photo. Every picture is a famous **person** (🧑), a **place** (📍) or a **movie** (🎬), always from India or the USA. The category is shown under the picture.
3. Teams shout out guesses. **The earlier you guess, the more it's worth:**

   | How much is revealed | Points |
   |---|---|
   | under ⅓ | **6** |
   | under ⅔ | **3** |
   | ⅔ or more | **1** |

   The yellow badge under the picture always shows what the answer is worth right now.
4. The host's phone shows the **answer on an index card**. When a team says it correctly, the host taps that team's **✔** button. The points are awarded at the current value, the full picture and the answer appear for a few seconds, and then the next picture starts.
5. If nobody can guess it, the host taps **Skip**. If the picture is fully revealed and nobody gets it within about 6 seconds, the game moves on by itself.
6. When the clock reaches 0, the buzzer sounds. The team with the most points wins. The host taps **NEW GAME** to play again.

### Host tips

- **Be strict but fair.** Decide in advance whether a first name alone, or a nickname, is enough.
- **Hints:** the index card shows a short hint in brackets. You can read it out if everyone is stuck.
- **Pause** if you need to settle an argument. The clock and the robot freeze until you tap Resume.
- **Quit to lobby** (red button) abandons the current game.
- The same pictures are not repeated until you've seen nearly all of them.

### Host buttons

| Button | What it does |
|---|---|
| **✔ Team 1 / ✔ Team 2** | Award the current points to that team and reveal the answer. |
| **Skip** | Reveal the answer and move on, with no points. |
| **Pause / Resume** | Freeze or restart the clock. |
| **Quit to lobby** | End the game and go back to the start screen. |

### Keyboard shortcuts (on the laptop showing the big screen)

`Space` start / pause · `1` Team 1 correct · `2` Team 2 correct · `S` skip · `R` reset to lobby · `F` fullscreen

You can run a whole game from the laptop keyboard alone if you don't want a phone host.

## Change what's in the game

- **More or different pictures:** edit `catalog.txt`. Each line is `Wikipedia page title | answer shown | hint`, under a `[person]`, `[place]` or `[movie]` heading. Then run:

  ```bash
  python3 download_images.py --update    # keep your current pictures and add new ones
  python3 download_images.py --refresh   # throw away the current set and draw a fresh random one
  python3 download_images.py --count 300 # how many pictures to keep (default 240)
  ```

- **Game length and other settings:** the 120-second timer and the scoring thresholds are set in
  `web/src/display/engine.js` (`CFG`). Run `cd web && npm run build` after changing them.

## Troubleshooting

| Problem | Fix |
|---|---|
| **Black or empty page** | You skipped the build. Run `cd web && npm install && npm run build`, then restart the server. |
| **"No images found — run: python3 download_images.py"** | Run the image download (see Install). |
| **The phone can't open the host link** | The phone must be on the same Wi-Fi as the laptop, not on mobile data or a guest network. Check that your laptop's firewall allows incoming connections to Python on port 8080. Some office or hotel networks block device-to-device traffic, so use your phone's hotspot for the laptop instead. |
| **The QR code shows the wrong address** | The laptop has several network connections. Type the correct `http://<laptop-ip>:8080/host` into the phone by hand. |
| **Still says "Waiting for host…"** | The phone page lost its connection. Reload the host page. It reconnects by itself within a few seconds. |
| **No sound** | Click the big screen once. Browsers block sound until you interact with the page. The yellow bar at the bottom disappears when sound is on. |
| **"Address already in use"** | Another program is using port 8080. Start the game on another port: `python3 server.py --port 9000`. |
| **Animations feel choppy** | Close other browser tabs and use Chrome in fullscreen. The animated background pauses itself during play to keep the clock smooth. |
| **`npm install` fails** | Check that your Node version is 20.19 or newer (`node --version`), and that your network allows `registry.npmjs.org`. |

## For developers

`cd web && npm run dev` starts a live-reload dev server (it needs `python3 server.py` running at the same time). See `CLAUDE.md` for how the code is organized.
