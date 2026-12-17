#!/usr/bin/env python3
"""Download images for the "Guess ?" game from Wikipedia / Wikimedia.

Usage:
  python3 download_images.py                 # download 240 images (skips ones already stored)
  python3 download_images.py --refresh       # wipe stored images and draw a NEW random set from the catalog
  python3 download_images.py --update        # keep what you have, top up to --count with new random picks
  python3 download_images.py --count 300     # choose how many to keep
  python3 download_images.py --seed 42       # reproducible random draw

The pool lives in catalog.txt (add your own lines!). Images land in images/ and
images/manifest.json is what the game reads.  No third-party packages needed.
"""
import argparse
import concurrent.futures as cf
import json
import random
import shutil
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IMG_DIR = ROOT / "images"
MANIFEST = IMG_DIR / "manifest.json"
CATALOG = ROOT / "catalog.txt"
API = "https://en.wikipedia.org/w/api.php"
UA = "GuessPartyGame/1.0 (local offline party game; python-urllib)"
THUMB = 1100          # px, long enough for a big screen
MIN_SIDE = 380        # reject tiny images
RATIO = {"person": 0.42, "place": 0.28, "movie": 0.30}


def http_get(url, retries=8):
    delay = 2
    for _ in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 503, 500, 502, 504):
                try:
                    wait = int(e.headers.get("Retry-After", ""))
                except ValueError:
                    wait = delay
                print(f"  (HTTP {e.code}, waiting {min(60, max(wait, delay))}s)", flush=True)
                time.sleep(min(60, max(wait, delay)))
                delay = min(30, delay * 2)
                continue
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(delay)
            delay = min(30, delay * 2)
    raise RuntimeError("giving up: " + url[:120])


def parse_catalog():
    items, cat = [], None
    for raw in CATALOG.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("[") and line.endswith("]"):
            cat = line[1:-1].strip().lower()
            continue
        parts = [p.strip() for p in line.split("|")]
        parts += [""] * (3 - len(parts))
        title, answer, hint = parts[:3]
        if not answer:
            answer = title.split(" (")[0]
        items.append({"title": title, "answer": answer, "hint": hint, "category": cat})
    return items


def api(**params):
    params.update(format="json", redirects=1)
    return json.loads(http_get(API + "?" + urllib.parse.urlencode(params)))["query"]


def resolver(data):
    alias = {}
    for key in ("normalized", "redirects"):
        for r in data.get(key, []):
            alias[r["from"]] = r["to"]
    def res(t):
        for _ in range(4):
            t = alias.get(t, t)
        return t
    return res


IMG_FIELDS = ("image", "image_name", "image_skyline", "poster", "image_file", "img")


def infobox_file(wikitext):
    """Pull the lead image filename out of an infobox (works for non-free posters too)."""
    import re
    wikitext = re.sub(r"<!--.*?-->", "", wikitext, flags=re.S)
    for f in IMG_FIELDS:
        m = re.search(r"\|\s*" + f + r"\s*=\s*([^\n|}]+)", wikitext)
        if not m:
            continue
        v = m.group(1).strip()
        v = re.sub(r"^\[\[(?:File|Image):", "", v, flags=re.I)
        v = re.sub(r"^(?:File|Image):", "", v, flags=re.I).strip()
        if re.search(r"\.(jpe?g|png)$", v, re.I):
            return v
    return None


def fallback(titles):
    """For titles pageimages couldn't serve (non-free movie posters etc.)."""
    out = {}
    for i in range(0, len(titles), 20):
        chunk = titles[i:i + 20]
        try:
            data = api(action="query", prop="revisions", rvprop="content", rvslots="main",
                       titles="|".join(chunk))
        except Exception as e:  # noqa: BLE001
            print(f"  (infobox lookup failed for a batch: {e})")
            continue
        res = resolver(data)
        pages = {p.get("title"): p for p in data["pages"].values()}
        files = {}
        for t in chunk:
            pg = pages.get(res(t), {})
            try:
                txt = pg["revisions"][0]["slots"]["main"]["*"]
            except (KeyError, IndexError):
                continue
            fn = infobox_file(txt)
            if fn:
                files[t] = "File:" + fn.replace("_", " ")
        if files:
            try:
                data = api(action="query", prop="imageinfo", iiprop="url|size", iiurlwidth=THUMB,
                           titles="|".join(set(files.values())))
            except Exception as e:  # noqa: BLE001
                print(f"  (imageinfo lookup failed for a batch: {e})")
                continue
            res2 = resolver(data)
            info = {p.get("title"): p.get("imageinfo", [{}])[0] for p in data["pages"].values()}
            for t, f in files.items():
                ii = info.get(res2(f), {})
                if ii.get("thumburl") and min(ii.get("thumbwidth", 0), ii.get("thumbheight", 0)) >= MIN_SIDE:
                    out[t] = {"source": ii["thumburl"], "width": ii["thumbwidth"], "height": ii["thumbheight"]}
        time.sleep(0.6)
    return out


def lookup(titles):
    """Batch-resolve Wikipedia titles to (thumbnail url, w, h)."""
    out = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        try:
            data = api(action="query", prop="pageimages", piprop="thumbnail", pithumbsize=THUMB,
                       titles="|".join(chunk))
        except Exception as e:  # noqa: BLE001
            print(f"  (lookup failed for a batch: {e})")
            continue
        res = resolver(data)
        by_title = {p.get("title"): p for p in data["pages"].values()}
        for t in chunk:
            th = by_title.get(res(t), {}).get("thumbnail")
            if th and min(th["width"], th["height"]) >= MIN_SIDE:
                out[t] = th
        time.sleep(0.6)
    missing = [t for t in titles if t not in out]
    if missing:
        out.update(fallback(missing))
    return out


STAMP = time.strftime("%m%d%H%M%S")


def fetch_one(item, th, idx):
    url = th["source"]
    ext = ".png" if url.lower().split("?")[0].endswith(".png") else ".jpg"
    fname = f"{item['category']}_{STAMP}{idx:03d}{ext}"
    time.sleep(0.4)
    data = http_get(url)
    if len(data) < 8000:
        raise RuntimeError("image too small")
    (IMG_DIR / fname).write_bytes(data)
    return {**item, "file": fname, "width": th["width"], "height": th["height"]}


def pick_targets(pool, count, rng):
    """Balanced random pick across categories (falls back to anything left)."""
    by_cat = {}
    for it in pool:
        by_cat.setdefault(it["category"], []).append(it)
    for v in by_cat.values():
        rng.shuffle(v)
    picks = []
    for c, share in RATIO.items():
        picks += by_cat.get(c, [])[:round(count * share)]
    return picks


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--count", type=int, default=240, help="images to keep (default 240)")
    ap.add_argument("--refresh", action="store_true", help="delete stored images and draw a fresh random set")
    ap.add_argument("--update", action="store_true", help="keep existing, add new random images up to --count")
    ap.add_argument("--seed", type=int, default=None)
    args = ap.parse_args()

    rng = random.Random(args.seed)
    IMG_DIR.mkdir(exist_ok=True)
    catalog = parse_catalog()
    print(f"Catalog pool: {len(catalog)} entries")

    existing = []
    if MANIFEST.exists() and not args.refresh:
        existing = [e for e in json.loads(MANIFEST.read_text())
                    if (IMG_DIR / e["file"]).exists()]
    old_files = {f for f in IMG_DIR.iterdir() if f.suffix.lower() in (".jpg", ".png")} if args.refresh else set()
    old_manifest = MANIFEST.read_text() if args.refresh and MANIFEST.exists() else None

    have = {e["title"] for e in existing}
    pool = [c for c in catalog if c["title"] not in have]
    rng.shuffle(pool)
    result = list(existing)
    next_idx = 1

    # Resolve in rounds so failed lookups are replaced by other catalog entries.
    attempts = 0
    while len(result) < args.count and pool and attempts < 6:
        attempts += 1
        need = args.count - len(result)
        want = pick_targets(pool, need + max(10, need // 8), rng)
        if not want:
            want = pool[:need + 10]
        want_ids = {w["title"] for w in want}
        pool = [p for p in pool if p["title"] not in want_ids]
        print(f"Round {attempts}: looking up {len(want)} titles...")
        found = lookup([w["title"] for w in want])
        todo = [(w, found[w["title"]]) for w in want if w["title"] in found]
        missing = [w["title"] for w in want if w["title"] not in found]
        if missing:
            print(f"  no usable image for {len(missing)}: {', '.join(missing[:8])}{'...' if len(missing) > 8 else ''}")
        todo = todo[:need]
        with cf.ThreadPoolExecutor(max_workers=3) as ex:
            futs = {}
            for k, (w, th) in enumerate(todo):
                futs[ex.submit(fetch_one, w, th, next_idx + k)] = w
            next_idx += len(todo)
            for n, fu in enumerate(cf.as_completed(futs), 1):
                w = futs[fu]
                try:
                    result.append(fu.result())
                    print(f"  [{n}/{len(todo)}] {w['answer']}")
                except Exception as e:  # noqa: BLE001
                    print(f"  FAILED {w['answer']}: {e}")
        if not args.refresh:
            MANIFEST.write_text(json.dumps(result, indent=1, ensure_ascii=False))

    if args.refresh:
        if len(result) < 20:
            print("Refresh produced too few images; keeping the old set.")
            for e in result:
                (IMG_DIR / e["file"]).unlink(missing_ok=True)
            return 1
        keep = {e["file"] for e in result}
        for f in old_files:
            if f.name not in keep:
                f.unlink()
        print("Replaced the previous image set.")
    rng.shuffle(result)
    MANIFEST.write_text(json.dumps(result, indent=1, ensure_ascii=False))
    counts = {}
    for e in result:
        counts[e["category"]] = counts.get(e["category"], 0) + 1
    print(f"\nDone. {len(result)} images stored in {IMG_DIR}  {counts}")
    if len(result) < args.count:
        print("Fewer than requested: add more lines to catalog.txt and re-run with --update.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
