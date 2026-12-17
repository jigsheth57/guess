# Guess ?

Two teams, 120 seconds, one very blurry picture. A Roborock-style robot vacuums the blur away
to reveal the photo — guess before it's clean!

| Revealed | Points |
|---|---|
| under ⅓ | 6 |
| under ⅔ | 3 |
| ⅔ or more | 1 |

## Run

```bash
python3 download_images.py     # one-time: downloads 240 images from Wikipedia (needs internet)
python3 server.py              # then play offline on your LAN
```

1. Open **http://localhost:8000/** on the big screen (press `F` for fullscreen; click once to enable sound).
2. The host scans the **QR code** with a phone on the same Wi-Fi. The phone shows the answer on an
   index card and has buttons: **Team ✔** (awards the current points), **Skip**, **Pause**.
3. Tap **START GAME** (phone or TV): 3-2-1 countdown, start fanfare, 120 s clock.

Keyboard on the TV laptop: `Space` start/pause · `1` / `2` team correct · `S` skip · `R` reset · `F` fullscreen.

## Refreshing images

```bash
python3 download_images.py --refresh   # wipe + draw a NEW random set from catalog.txt (~400 entries)
python3 download_images.py --update    # keep current images, top up with new ones
python3 download_images.py --count 300 # change how many to keep
```

`catalog.txt` is the pool (`wikipedia_title | answer | hint`, grouped under `[person]`, `[place]`,
`[movie]`) — add your own lines. The game remembers which images it already used (per browser) and
avoids repeats until the pool is exhausted.

Notes: the host phone must reach the laptop (guest/corporate Wi-Fi often blocks this; a phone
hotspot works). Use `python3 server.py --port 9000` for another port. Images come from Wikipedia /
Wikimedia (including non-free film posters) — for private, local play.
