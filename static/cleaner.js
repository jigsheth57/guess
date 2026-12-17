// Roomba-style wandering robot that "cleans" (reveals) a W x H stage.
// Pure logic (no DOM) so it can be simulated headlessly.
class Cleaner {
  constructor(W, H, opts = {}) {
    this.W = W; this.H = H;
    this.D = opts.diameter || 0.15 * Math.max(W, H); // robot diameter
    this.speed = opts.speed || 0.125 * Math.max(W, H);   // units / sec
    this.turnRate = opts.turnRate || 3.4;                // rad / sec
    this.cell = Math.max(8, Math.round(this.D / 7));
    this.cols = Math.ceil(W / this.cell); this.rows = Math.ceil(H / this.cell);
    this.grid = new Uint8Array(this.cols * this.rows);
    this.cleaned = 0;
    this.seekAt = opts.seekAt ?? 0.3;                   // start hunting leftovers after this coverage
    // start somewhere on an edge, pointing inward
    const edge = Math.floor(Math.random() * 4);
    this.x = edge === 0 ? 0 : edge === 1 ? W : Math.random() * W;
    this.y = edge === 2 ? 0 : edge === 3 ? H : Math.random() * H;
    this.heading = Math.atan2(H / 2 - this.y, W / 2 - this.x) + (Math.random() - .5);
    this.want = this.heading; this.turnT = 0; this.pause = 0; this.target = null;
    this.prevX = this.x; this.prevY = this.y;
    this.mark();
  }
  get pct() { return this.cleaned / this.grid.length; }
  mark() {
    const r = this.D * 0.56, c = this.cell;
    const x0 = Math.max(0, Math.floor((this.x - r) / c)), x1 = Math.min(this.cols - 1, Math.floor((this.x + r) / c));
    const y0 = Math.max(0, Math.floor((this.y - r) / c)), y1 = Math.min(this.rows - 1, Math.floor((this.y + r) / c));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const k = j * this.cols + i;
      if (this.grid[k]) continue;
      const dx = (i + .5) * c - this.x, dy = (j + .5) * c - this.y;
      if (dx * dx + dy * dy <= r * r) { this.grid[k] = 1; this.cleaned++; }
    }
  }
  pickTarget() {
    let best = null, bd = 1e18;
    for (let n = 0; n < 80; n++) {            // sample random leftover cells, go for the nearest
      const k = Math.floor(Math.random() * this.grid.length);
      if (this.grid[k]) continue;
      const tx = ((k % this.cols) + .5) * this.cell, ty = (Math.floor(k / this.cols) + .5) * this.cell;
      const d = (tx - this.x) ** 2 + (ty - this.y) ** 2;
      if (d < bd) { bd = d; best = { k, x: tx, y: ty }; }
    }
    if (!best) {                               // exhaustive fallback
      for (let k = 0; k < this.grid.length; k++) if (!this.grid[k]) {
        best = { k, x: ((k % this.cols) + .5) * this.cell, y: (Math.floor(k / this.cols) + .5) * this.cell }; break;
      }
    }
    return best;
  }
  step(dt) {
    this.prevX = this.x; this.prevY = this.y;
    if (this.pause > 0) { this.pause -= dt; return; }
    const seeking = this.pct > this.seekAt;
    if (seeking) {
      if (!this.target || this.grid[this.target.k]) this.target = this.pickTarget();
      if (this.target) this.want = Math.atan2(this.target.y - this.y, this.target.x - this.x);
    } else {
      this.turnT -= dt;
      if (this.turnT <= 0) { this.want = this.heading + (Math.random() - .5) * 2.4; this.turnT = 0.7 + Math.random() * 2.2; }
    }
    // steer with limited turn rate
    let d = this.want - this.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const m = this.turnRate * dt;
    this.heading += Math.abs(d) < m ? d : Math.sign(d) * m;
    // when hunting a far target and badly misaligned, slow down to turn (like a real robot)
    const slow = Math.abs(d) > 1.2 ? 0.45 : (seeking ? 1.7 : 1);
    let nx = this.x + Math.cos(this.heading) * this.speed * dt * slow;
    let ny = this.y + Math.sin(this.heading) * this.speed * dt * slow;
    const mx = this.D * 0.3, my = this.D * 0.3;
    if (nx < mx || nx > this.W - mx || ny < my || ny > this.H - my) {   // bumper hit
      nx = Math.min(this.W - mx, Math.max(mx, nx)); ny = Math.min(this.H - my, Math.max(my, ny));
      const toC = Math.atan2(this.H / 2 - ny, this.W / 2 - nx);
      this.heading = this.want = toC + (Math.random() - .5) * 2.2;
      this.pause = 0.18; this.turnT = 1;
    }
    this.x = nx; this.y = ny;
    this.mark();
  }
}
if (typeof module !== 'undefined') module.exports = { Cleaner };
