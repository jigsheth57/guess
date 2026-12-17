/* Guess ? — big-screen display. This page owns the game clock; the host phone sends commands. */
const $ = s => document.querySelector(s);
const CFG = { seconds: 120, interlude: 3.4, grace: 6, maxLong: 1000, fullAt: 0.97 };
const CATS = { person: '🧑 WHO IS THIS?', place: '📍 WHERE IS THIS?', movie: '🎬 NAME THE MOVIE' };

const G = {
  phase: 'lobby',          // lobby | countdown | playing | interlude | paused | ended
  prevPhase: 'playing',
  timeLeft: CFG.seconds, scoreA: 0, scoreB: 0, nameA: 'Team 1', nameB: 'Team 2',
  item: null, round: 0, pct: 0, points: 6, interlude: 0, grace: 0, banner: '', cd: 0,
};
let manifest = [], queue = [], cleaner = null, img = null;
let vacOn = false, lastPause = 0;
let W = 1000, H = 667, mask, mctx, sharp, sctx, lastTick = 0, lastSecond = -1;

/* ---------------- images ---------------- */
const seenKey = 'guess.seen';
const seen = () => new Set(JSON.parse(localStorage.getItem(seenKey) || '[]'));
function buildQueue() {
  let s = seen();
  let fresh = manifest.filter(m => !s.has(m.file));
  if (fresh.length < 12) { localStorage.removeItem(seenKey); fresh = manifest.slice(); }
  for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
  // interleave categories so it's not 5 movies in a row
  const by = {}; fresh.forEach(m => (by[m.category] = by[m.category] || []).push(m));
  const out = []; const cats = Object.keys(by);
  while (out.length < fresh.length) {
    for (const c of cats.sort(() => Math.random() - .5)) if (by[c].length) out.push(by[c].shift());
  }
  queue = out;
}
function markSeen(m) { const s = seen(); s.add(m.file); localStorage.setItem(seenKey, JSON.stringify([...s])); }
function loadItem(m) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res({ m, im });
    im.onerror = () => res(null);
    im.src = '/images/' + m.file;
  });
}
async function takeNext() {
  for (let guard = 0; guard < 20; guard++) {
    if (!queue.length) buildQueue();
    const loaded = await loadItem(queue.shift());
    if (queue.length) new Image().src = '/images/' + queue[0].file;   // warm the cache for the next round
    if (loaded) return loaded;
  }
  return null;
}

/* ---------------- stage ---------------- */
function layoutStage() {
  const box = $('#stageBox'), st = $('#stage');
  const bw = box.clientWidth - 8, bh = box.clientHeight - 8;
  const k = Math.min(bw / W, bh / H);
  st.style.width = Math.floor(W * k) + 'px'; st.style.height = Math.floor(H * k) + 'px';
  $('#blur').style.filter = `blur(${Math.max(14, W * k * 0.055)}px) saturate(1.15)`;
}
new ResizeObserver(layoutStage).observe($('#stageBox'));

async function startRound() {
  const got = await takeNext();
  if (!got) return false;
  img = got.im; G.item = got.m; G.round++; G.pct = 0; G.points = 6; G.grace = 0;
  markSeen(got.m);
  const sc = CFG.maxLong / Math.max(img.naturalWidth, img.naturalHeight);
  W = Math.round(img.naturalWidth * sc); H = Math.round(img.naturalHeight * sc);
  sharp = $('#sharp'); sharp.width = W; sharp.height = H; sctx = sharp.getContext('2d');
  mask = document.createElement('canvas'); mask.width = W; mask.height = H; mctx = mask.getContext('2d');
  $('#blur').src = img.src;
  layoutStage();
  cleaner = new Cleaner(W, H);
  mctx.lineCap = 'round'; mctx.strokeStyle = '#fff'; mctx.fillStyle = '#fff';
  mctx.lineWidth = cleaner.D * 1.08;
  $('#robot').style.width = (cleaner.D / W * 100) + '%';
  $('#robot').style.height = (cleaner.D / H * 100) + '%';
  $('#robot').classList.remove('off');
  $('#answerBanner').classList.remove('show');
  $('#cat').textContent = CATS[G.item.category] || '❓ GUESS!';
  drawStage(); placeRobot();
  return true;
}
function drawStage(full) {
  sctx.globalCompositeOperation = 'source-over';
  sctx.clearRect(0, 0, W, H);
  sctx.drawImage(img, 0, 0, W, H);
  if (!full) { sctx.globalCompositeOperation = 'destination-in'; sctx.drawImage(mask, 0, 0); }
}
function placeRobot() {
  const r = $('#robot');
  r.style.left = (cleaner.x / W * 100) + '%'; r.style.top = (cleaner.y / H * 100) + '%';
  r.style.transform = `translate(-50%,-50%) rotate(${cleaner.heading}rad)`;
}
function pointsFor(p) { return p < 1 / 3 ? 6 : p < 2 / 3 ? 3 : 1; }

/* ---------------- game flow ---------------- */
async function newGame() {
  Object.assign(G, { scoreA: 0, scoreB: 0, timeLeft: CFG.seconds, round: 0 });
  buildQueue();
  paintScores(); paintTimer();
  show('countdown');
  G.phase = 'countdown';
  if (!(await startRound())) { G.phase = 'lobby'; show('lobby'); return; }
  $('#robot').classList.add('off');
  for (let n = 3; n >= 1; n--) {
    if (G.phase !== 'countdown') return;
    $('#cdNum').textContent = n; restart($('#cdNum')); Snd.beep(false);
    await sleep(1000);
  }
  if (G.phase !== 'countdown') return;
  $('#cdNum').textContent = 'GO!'; restart($('#cdNum')); Snd.fanfare();
  await sleep(700);
  if (G.phase !== 'countdown') return;
  show(null); G.phase = 'playing'; $('#robot').classList.remove('off');
  lastTick = performance.now();
}
function restart(el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
function show(id) {
  document.querySelectorAll('.overlay').forEach(o => o.classList.toggle('show', o.id === id));
}

function award(team, why = 'Skipped') {   // team: 'A' | 'B' | null (skip / nobody)
  if (G.phase !== 'playing') return;
  const pts = pointsFor(G.pct);
  if (team) {
    G['score' + team] += pts; Snd.correct(); paintScores();
    const el = $('#team' + team); $('#plus' + team).textContent = '+' + pts;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    G.banner = `✔ ${G['name' + team]}  +${pts}`;
  } else { Snd.skip(); G.banner = why; }
  drawStage(true); $('#robot').classList.add('off');
  const b = $('#answerBanner');
  b.innerHTML = `${esc(G.item.answer)}<small>${esc(G.banner)}</small>`; b.classList.add('show');
  G.phase = 'interlude'; G.interlude = CFG.interlude;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function nextRound() {
  G.phase = 'loading';
  const ok = await startRound();
  G.phase = ok ? 'playing' : 'ended';
  lastTick = performance.now();
  if (!ok) endGame();
}
function endGame() {
  G.phase = 'ended'; G.timeLeft = 0; paintTimer();
  $('#robot').classList.add('off');
  const a = G.scoreA, b = G.scoreB;
  $('#winner').textContent = a === b ? "It's a tie!" : `🏆 ${a > b ? G.nameA : G.nameB} wins!`;
  $('#fnA').textContent = G.nameA; $('#fsA').textContent = a;
  $('#fnB').textContent = G.nameB; $('#fsB').textContent = b;
  show('end'); Snd.buzzer(); setTimeout(() => G.phase === 'ended' && Snd.win(), 1300);
}
function pauseToggle() {
  if (G.phase === 'playing') { G.prevPhase = 'playing'; G.phase = 'paused'; show('paused'); }
  else if (G.phase === 'paused') { G.phase = 'playing'; show(null); lastTick = performance.now(); }
}
function reset() {
  G.phase = 'lobby'; G.item = null; show('lobby');
  Object.assign(G, { scoreA: 0, scoreB: 0, timeLeft: CFG.seconds }); paintScores(); paintTimer();
}

function command(c) {
  switch (c.cmd) {
    case 'start': if (G.phase === 'lobby' || G.phase === 'ended') newGame(); break;
    case 'correctA': award('A'); break;
    case 'correctB': award('B'); break;
    case 'skip': award(null); break;
    case 'pause': pauseToggle(); break;
    case 'reset': reset(); break;
    case 'names':
      if (c.a) G.nameA = String(c.a).slice(0, 18); if (c.b) G.nameB = String(c.b).slice(0, 18);
      $('#nameA').textContent = G.nameA; $('#nameB').textContent = G.nameB; break;
  }
}

/* ---------------- main loop ---------------- */
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(1, Math.max(0, (now - lastTick) / 1000 || 0)); lastTick = now;   // wall-clock for the timer
  const dt = Math.min(0.05, real);                                                     // capped for robot physics
  if (G.phase === 'playing' && cleaner) {
    G.timeLeft -= real;
    for (let left = real, n = 0; left > 1e-6 && n < 8; n++) { const d = Math.min(0.05, left); cleaner.step(d); left -= d; mctx.beginPath(); mctx.moveTo(cleaner.prevX, cleaner.prevY); mctx.lineTo(cleaner.x, cleaner.y); mctx.stroke(); }
    G.pct = cleaner.pct >= CFG.fullAt ? 1 : cleaner.pct;
    G.points = pointsFor(G.pct);
    if (cleaner.pct >= CFG.fullAt) {
      mctx.fillRect(0, 0, W, H);
      G.grace += real;
      if (G.grace > CFG.grace) { award(null, 'Nobody got it'); }
    }
    if (G.phase === 'playing') { drawStage(cleaner.pct >= CFG.fullAt); placeRobot(); }
    const s = Math.ceil(G.timeLeft);
    if (s !== lastSecond) { lastSecond = s; if (s <= 10 && s > 0) Snd.tick(); }
    if (G.timeLeft <= 0) { G.timeLeft = 0; paintTimer(); endGame(); }
  } else if (G.phase === 'interlude') {
    G.interlude -= real;
    if (G.interlude <= 0) nextRound();
  }
  // robot vacuum sound follows the robot
  const cleaning = G.phase === 'playing' && cleaner && cleaner.pct < CFG.fullAt;
  if (cleaning !== vacOn) { vacOn = cleaning; cleaning ? Snd.vacStart() : Snd.vacStop(); }
  if (cleaning) {
    Snd.vacPitch(cleaner.pct > cleaner.seekAt ? 1.25 : 1);
    if (cleaner.pause > 0 && lastPause <= 0) Snd.bump();
    lastPause = cleaner.pause;
  }
  paintTimer(); paintHud();
}
function paintTimer() {
  const s = Math.max(0, Math.ceil(G.timeLeft));
  const t = $('#timer'); const txt = String(s);
  if (t.firstChild.nodeValue !== txt) t.firstChild.nodeValue = txt;
  t.classList.toggle('low', s <= 10 && s > 0 && G.phase !== 'lobby');
  $('#timebar i').style.width = (Math.max(0, G.timeLeft) / CFG.seconds * 100) + '%';
}
function paintScores() { $('#scoreA').textContent = G.scoreA; $('#scoreB').textContent = G.scoreB; }
function paintHud() {
  const p = $('#pts'); p.textContent = `${G.points} ${G.points === 1 ? 'PT' : 'PTS'}`;
  p.className = G.points === 6 ? '' : 'p' + G.points;
  $('#meter i').style.width = (G.pct * 100) + '%';
  $('#round').textContent = G.round ? 'Round ' + G.round : '';
  $('#nameA').textContent = G.nameA; $('#nameB').textContent = G.nameB;
}

/* ---------------- host link ---------------- */
let cmdSince = 0;
async function pollCmds() {
  try {
    const r = await (await fetch('/api/cmds?since=' + cmdSince)).json();
    if (r.next < cmdSince) cmdSince = r.next;       // server restarted / log trimmed
    else { r.cmds.forEach(command); cmdSince = r.next; }
    const ok = r.host_age !== null && r.host_age < 6;
    const hs = $('#hostStat'); hs.className = ok ? 'ok' : 'no';
    hs.textContent = ok ? '✅ Host connected' : '📱 Waiting for host…';
  } catch (e) { /* server restarting */ }
  setTimeout(pollCmds, 200);
}
function postState() {
  const it = G.item;
  const body = {
    phase: G.phase, timeLeft: Math.max(0, Math.ceil(G.timeLeft)), scoreA: G.scoreA, scoreB: G.scoreB,
    nameA: G.nameA, nameB: G.nameB, round: G.round, pct: Math.round(G.pct * 100), points: G.points,
    answer: it ? it.answer : '', hint: it ? it.hint : '', category: it ? it.category : '',
    banner: G.banner, sound: Snd.ready(), hasImages: manifest.length > 0,
  };
  fetch('/api/state', { method: 'POST', body: JSON.stringify(body) }).catch(() => {});
}

/* ---------------- boot ---------------- */
async function boot() {
  try { manifest = await (await fetch('/images/manifest.json')).json(); } catch (e) { manifest = []; }
  if (!manifest.length) $('#empty').textContent = 'No images found — run:  python3 download_images.py';
  const info = await (await fetch('/api/info')).json();
  $('#hostUrl').textContent = info.host_url;
  try {
    const qr = qrcode(0, 'M'); qr.addData(info.host_url); qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 1 });
  } catch (e) { $('#qr').textContent = info.host_url; }
  const s = await (await fetch('/api/cmds?since=0')).json(); cmdSince = s.next;
  pollCmds(); setInterval(postState, 250);
  requestAnimationFrame(t => { lastTick = t; frame(t); });
  layoutStage(); paintScores(); paintTimer();
}
$('#startBtn').onclick = () => command({ cmd: 'start' });
const unlock = () => { Snd.unlock(); $('#sound').style.display = Snd.ready() ? 'none' : 'block'; };
['pointerdown', 'keydown'].forEach(e => addEventListener(e, unlock));
$('#sound').onclick = unlock;
setInterval(() => { $('#sound').style.display = Snd.ready() ? 'none' : 'block'; }, 1000);
addEventListener('keydown', e => {   // handy shortcuts if the host plays from the laptop
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); G.phase === 'lobby' || G.phase === 'ended' ? command({ cmd: 'start' }) : command({ cmd: 'pause' }); }
  else if (k === '1') command({ cmd: 'correctA' });
  else if (k === '2') command({ cmd: 'correctB' });
  else if (k === 's') command({ cmd: 'skip' });
  else if (k === 'r') command({ cmd: 'reset' });
  else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
boot();
