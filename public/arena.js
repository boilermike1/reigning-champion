// The arena: fighters as points of light that settle into drawings, a hologram while a drawing is on
// its way, and fights choreographed from the moves Claude picks for each line (see beats in play()).
import { guessArt } from './emoji.js';

const el = (tag, props) => Object.assign(document.createElement(tag), props);
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const span = (u, a, b) => ease((u - a) / (b - a));             // 0 before a, 1 after b
const bump = (u, a, b, c, d) => span(u, a, b) * (1 - span(u, c, d)); // up over a-b, back over c-d
const mix = (a, b, k) => a + (b - a) * k;

// ---------- drawings ----------
// Loads a fighter's drawing and cuts out its flat background. Returns a square canvas, or null.
const cutouts = new Map();
export function cutout(url, size = 520) {
  const key = size + url;
  if (!cutouts.has(key)) cutouts.set(key, makeCutout(url, size).catch(() => { cutouts.delete(key); return null; }));
  return cutouts.get(key);
}
async function makeCutout(url, S) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = el('canvas', { width: S, height: S }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, S, S);
  const im = g.getImageData(0, 0, S, S), p = im.data, n = S * S;
  const corner = [0, S - 1, n - S, n - 1].map((i) => i * 4), bg = [0, 1, 2].map((k) => corner.reduce((t, i) => t + p[i + k], 0) / 4);
  const far = new Float32Array(n);
  for (let i = 0; i < n; i++) far[i] = Math.hypot(p[i * 4] - bg[0], p[i * 4 + 1] - bg[1], p[i * 4 + 2] - bg[2]);
  // Background: whatever connects to the border, plus enclosed gaps of nearly the same color.
  const out = new Uint8Array(n), todo = [];
  const add = (i, max) => { if (!out[i] && far[i] < max) { out[i] = 1; todo.push(i); } };
  for (let k = 0; k < S; k++) [k, n - S + k, k * S, k * S + S - 1].forEach((i) => add(i, 110));
  for (let i = 0; i < n; i++) add(i, 50);
  while (todo.length) { const i = todo.pop(), x = i % S; if (x) add(i - 1, 110); if (x < S - 1) add(i + 1, 110); if (i >= S) add(i - S, 110); if (i < n - S) add(i + S, 110); }
  // Edge pixels are part background: work out how much, and take that color back out.
  let edge = [];
  for (let i = 0; i < n; i++) if (out[i]) { p[i * 4 + 3] = 0; edge.push(i); }
  for (let ring = 0; ring < Math.round(S / 200); ring++) {
    const next = [];
    edge.forEach((i) => {
      const x = i % S;
      [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S].forEach((j) => {
        if (j < 0 || j >= n || out[j]) return;
        out[j] = 1; next.push(j);
        const a = clamp((far[j] - 60) / 150);
        if (a < 1) { for (let k = 0; k < 3; k++) p[j * 4 + k] = a ? (p[j * 4 + k] - (1 - a) * bg[k]) / a : 0; p[j * 4 + 3] = 255 * a; }
      });
    });
    edge = next;
  }
  g.putImageData(im, 0, 0);
  return c;
}

// Draws emoji art (main fighter, group size, extras) on an N-pixel square.
const SPOT = { held: [[0.15, 0.52, 82]], head: [[0.5, 0.13, 74]], back: [[0.82, 0.4, 92]], feet: [[0.36, 0.89, 56], [0.62, 0.89, 56]], around: [[0.14, 0.24, 58], [0.86, 0.3, 58], [0.16, 0.8, 58], [0.84, 0.8, 58]] };
function drawArt(g, art, N) {
  const put = (ch, x, y, s) => { g.font = s / 240 * N + 'px sans-serif'; g.fillText(ch, x * N, y * N); };
  const behind = art.extras.filter((x) => x.place === 'back'), front = art.extras.filter((x) => x.place !== 'back');
  const extra = (x, i) => SPOT[x.place].forEach(([a, b, s]) => put(x.emoji, a, clamp(b + i * 0.05, 0.1, 0.9), s));
  behind.forEach(extra);
  if (art.amount === 'many') for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 0.42; put(art.main, 0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, 30 + (i * 7) % 13); }
  else if (art.amount === 'few') [[0.5, 0.3, 104], [0.27, 0.66, 104], [0.73, 0.66, 104]].forEach(([x, y, s]) => put(art.main, x, y, s));
  else put(art.main, 0.5, 0.5, front.length ? 164 : 188);
  front.forEach(extra);
}

// A still picture of a fighter's emoji, for lists. Null when nothing fits its name.
export function standIn(f, size) {
  const art = f.art || guessArt(f.name);
  if (!art) return null;
  const c = el('canvas', { width: size, height: size }), g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  drawArt(g, art, size);
  return c;
}

// ---------- moves ----------
// Each move gives the poses of the attacker (A) and defender (D) at time u (0 to 1). Offsets are in
// fighter widths; x is toward the opponent for A and away from the attacker for D. gap = distance to
// contact. hits = when blows land.
const MOVES = {
  charge: { hits: [0.44], at: (u, gap) => ({
    A: { x: -0.22 * bump(u, 0, 0.2, 0.26, 0.4) + gap * bump(u, 0.28, 0.44, 0.6, 0.92), rot: 0.22 * bump(u, 0.24, 0.36, 0.46, 0.6), sx: 1 + 0.14 * bump(u, 0.26, 0.38, 0.44, 0.52) },
    D: { x: 0.24 * bump(u, 0.43, 0.54, 0.62, 0.95), rot: 0.28 * bump(u, 0.43, 0.52, 0.62, 0.9), sx: 1 - 0.18 * bump(u, 0.43, 0.46, 0.5, 0.62) } }) },
  slam: { hits: [0.5], ring: true, at: (u, gap) => ({
    A: { x: (gap + 0.3) * bump(u, 0.1, 0.38, 0.62, 0.95), y: -0.75 * span(u, 0.08, 0.34) * (1 - Math.pow(clamp((u - 0.38) / 0.12), 2)) - 0.25 * bump(u, 0.58, 0.72, 0.76, 0.95), sy: 1 + 0.12 * bump(u, 0.38, 0.46, 0.48, 0.52) - 0.2 * bump(u, 0.49, 0.53, 0.56, 0.66) },
    D: { sy: 1 - 0.42 * bump(u, 0.48, 0.52, 0.6, 0.85), sx: 1 + 0.22 * bump(u, 0.48, 0.52, 0.6, 0.85), y: 0.1 * bump(u, 0.48, 0.52, 0.6, 0.85) } }) },
  throw: { hits: [0.56], shot: [0.28, 0.56], at: (u) => ({
    A: { x: -0.12 * bump(u, 0, 0.2, 0.24, 0.32) + 0.14 * bump(u, 0.25, 0.32, 0.4, 0.6), rot: -0.24 * bump(u, 0.02, 0.2, 0.24, 0.32) + 0.2 * bump(u, 0.25, 0.32, 0.4, 0.6) },
    D: { x: 0.2 * bump(u, 0.55, 0.64, 0.7, 0.95), rot: 0.34 * bump(u, 0.55, 0.64, 0.7, 0.95) } }) },
  spin: { hits: [0.4, 0.52, 0.64], at: (u, gap) => ({
    A: { x: gap * bump(u, 0.14, 0.38, 0.68, 0.94), rot: TAU * 3 * span(u, 0.1, 0.84), sx: 0.94, sy: 0.94 },
    D: { x: 0.2 * bump(u, 0.38, 0.62, 0.7, 0.95) + 0.03 * Math.sin(u * 90) * bump(u, 0.38, 0.42, 0.64, 0.7), rot: 0.2 * bump(u, 0.38, 0.62, 0.7, 0.95) } }) },
  swarm: { hits: [0.42, 0.55, 0.66], at: (u) => ({
    A: { swarm: bump(u, 0.08, 0.34, 0.68, 0.9) },
    D: { x: 0.05 * Math.sin(u * 70) * bump(u, 0.3, 0.4, 0.66, 0.74), rot: 0.1 * Math.sin(u * 52) * bump(u, 0.3, 0.4, 0.66, 0.8), sy: 1 - 0.14 * bump(u, 0.36, 0.5, 0.66, 0.85) } }) },
  beam: { hits: [0.34, 0.48, 0.62], beam: [0.24, 0.68], at: (u) => ({
    A: { x: -0.08 * bump(u, 0.02, 0.2, 0.66, 0.8), sx: 1 + 0.05 * bump(u, 0.22, 0.28, 0.64, 0.7), sy: 1 + 0.05 * bump(u, 0.22, 0.28, 0.64, 0.7) },
    D: { x: 0.26 * bump(u, 0.28, 0.66, 0.72, 0.95) + 0.02 * Math.sin(u * 110) * bump(u, 0.26, 0.3, 0.64, 0.68), rot: 0.16 * bump(u, 0.28, 0.6, 0.7, 0.92) } }) },
  dodge: { hits: [0.72], ring: true, at: (u, gap) => ({
    A: { x: gap * 1.2 * bump(u, 0.24, 0.5, 0.74, 0.96), y: -0.72 * bump(u, 0.18, 0.4, 0.5, 0.7), rot: TAU * span(u, 0.2, 0.68) },
    D: { x: -gap * 1.1 * bump(u, 0.16, 0.42, 0.72, 0.96), rot: -0.5 * bump(u, 0.34, 0.5, 0.74, 0.92), y: 0.06 * bump(u, 0.4, 0.5, 0.7, 0.9) } }) },
  trap: { hits: [0.5], rope: [0.12, 0.5, 0.86], at: (u) => ({
    A: { x: 0.12 * bump(u, 0.05, 0.25, 0.5, 0.8), y: -0.06 * bump(u, 0.05, 0.25, 0.5, 0.8) },
    D: { x: 0.035 * Math.sin(u * 80) * bump(u, 0.4, 0.5, 0.76, 0.84), sx: 1 - 0.24 * bump(u, 0.3, 0.5, 0.8, 0.92), sy: 1 + 0.05 * bump(u, 0.3, 0.5, 0.8, 0.92), rot: 0.08 * Math.sin(u * 44) * bump(u, 0.45, 0.52, 0.76, 0.84) } }) },
  outlast: { hits: [], at: (u, gap) => ({
    A: { sy: 1 + 0.03 * Math.sin(u * 14) },
    D: { x: -gap * 0.55 * Math.abs(Math.sin(u * 9.4)) * (1 - span(u, 0.5, 0.68)), y: -0.14 * Math.abs(Math.sin(u * 18.8)) * (1 - span(u, 0.5, 0.68)) + 0.1 * bump(u, 0.62, 0.78, 0.9, 1), rot: 0.3 * bump(u, 0.6, 0.78, 0.9, 1), sy: 1 - 0.18 * bump(u, 0.6, 0.78, 0.9, 1) } }) },
  trick: { hits: [0.54], at: (u, gap) => ({
    A: { a: 1 - bump(u, 0.1, 0.24, 0.32, 0.42) - bump(u, 0.7, 0.78, 0.82, 0.92), x: (gap * 2 + 0.55) * (u > 0.28 && u < 0.8 ? 1 : 0) - 0.16 * bump(u, 0.44, 0.54, 0.6, 0.7), flip: u > 0.28 && u < 0.8 },
    D: { x: -0.24 * bump(u, 0.53, 0.62, 0.72, 0.95), rot: -0.3 * bump(u, 0.53, 0.62, 0.72, 0.95) } }) },
};
// How the loser leaves, from the last blow (v = 0) to the end (v = 1).
const EXITS = {
  launched: (v) => ({ x: 1.5 * v, y: -1.7 * v + 0.35 * v * v, rot: 9 * v, sx: 1 - 0.75 * v, sy: 1 - 0.75 * v, a: 1 - span(v, 0.75, 1) }),
  toppled: (v) => ({ x: 0.16 * span(v, 0, 0.3), y: 0.3 * span(v, 0.08, 0.32), rot: 1.5 * span(v, 0.05, 0.32), a: 1 - span(v, 0.72, 1) }),
  scattered: () => ({ burst: 1 }),
  shrunk: (v) => ({ y: 0.4 * ease(v), sx: 1 - 0.95 * ease(v), sy: 1 - 0.95 * ease(v), rot: 0.2 * Math.sin(v * 26), a: 1 - span(v, 0.85, 1) }),
  dragged: (v) => ({ x: 2.4 * v * v, rot: 0.5 * span(v, 0, 0.3), y: 0.12 * span(v, 0, 0.3) }),
  stuck: (v) => ({ sink: ease(v), x: 0.025 * Math.sin(v * 60) * (1 - v) }),
  leaves: (v) => ({ flip: v > 0.12, x: 2.2 * span(v, 0.2, 1), y: -0.07 * Math.abs(Math.sin(v * 20)), a: 1 - span(v, 0.85, 1) }),
};
const MOVE_TIME = 2.4, FINISH = 3.6; // seconds for one move, and for the finish with its exit
const PAUSE = 0.5; // a breath after each move, in fights of more than three (the older ones)

export class Arena {
  constructor(canvas) {
    this.cv = canvas; this.phase = 'idle'; this.winner = null; this.age = 0; this.fx = []; this.shake = 0; this.slow = 0;
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.a = this.cloud(null, -1); this.b = this.cloud(null, 1);
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(canvas);
    this.size();
    const loop = () => { this.draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  size() {
    const d = Math.min(2, window.devicePixelRatio || 1), w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w) return;
    this.cv.width = w * d; this.cv.height = h * d; this.W = w; this.H = h; this.D = d; this.snap = true;
  }
  // Turns a drawing, emoji art or the words themselves into a cloud of colored points.
  cloud(f, side, pic) {
    const N = 240, c = el('canvas', { width: N, height: N }), g = c.getContext('2d', { willReadFrequently: true }), pts = [];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const art = f && (f.art || guessArt(f.name));
    let step = 3, face = null;
    if (pic) {
      // Fighters are drawn facing left; the champion stands on the left, so mirror it.
      face = el('canvas', { width: pic.width, height: pic.height });
      const q = face.getContext('2d');
      if (side < 0) { q.translate(pic.width, 0); q.scale(-1, 1); }
      q.drawImage(pic, 0, 0);
      g.drawImage(face, 0, 0, N, N); step = 4;
    } else if (!f) { g.fillStyle = '#4d8790'; g.font = "600 190px 'Funnel Display', sans-serif"; g.fillText('?', N / 2, N / 2 + 8); }
    else if (art) {
      if (side < 0) { g.translate(N, 0); g.scale(-1, 1); }
      drawArt(g, art, N);
    } else {
      const lines = []; let ln = '';
      f.name.split(/\s+/).forEach((w) => { if ((ln + ' ' + w).trim().length > 9 && ln) { lines.push(ln); ln = w; } else ln = (ln + ' ' + w).trim(); });
      lines.push(ln);
      const long = Math.max(...lines.map((l) => l.length)), s = Math.min(80, 380 / long, 210 / lines.length);
      g.fillStyle = side < 0 ? '#eaff8f' : '#ff9d8a'; g.font = '700 ' + s + "px 'Funnel Display', sans-serif";
      lines.forEach((l, i) => g.fillText(l, N / 2, N / 2 + (i - (lines.length - 1) / 2) * s, N - 6));
    }
    const px = g.getImageData(0, 0, N, N).data, up = (v) => Math.min(255, Math.round(v * 0.88 + 34));
    for (let y = 0; y < N; y += step) for (let x = 0; x < N; x += step) {
      const i = (y * N + x) * 4;
      if (px[i + 3] > 110) pts.push({ hx: x / N - 0.5, hy: y / N - 0.5, c: 'rgb(' + up(px[i]) + ',' + up(px[i + 1]) + ',' + up(px[i + 2]) + ')', z: Math.random() - 0.5, k: 0.05 + Math.random() * 0.07, ph: Math.random() * TAU, x: null, vx: 0, vy: 0 });
    }
    return { pts, side, face, dot: step / 3 * 2.2, solid: 0, born: performance.now(), pending: false, trail: [] };
  }
  // Swaps in a fighter. When it already had points on screen, they fly to their new places.
  put(which, f, pic) {
    const old = this[which], nu = this.cloud(f, which === 'a' ? -1 : 1, pic);
    if (old.pts.length && old.pts[0].x !== null) nu.pts.forEach((p) => { const o = old.pts[Math.floor(Math.random() * old.pts.length)]; p.x = o.x; p.y = o.y; });
    nu.pending = old.pending && !pic;
    this[which] = nu;
  }
  // Hologram mode: shown on the challenger's side until its drawing arrives.
  pending(on) { this.b.pending = on; }
  set(phase, winner) {
    const cut = this.script;
    this.phase = phase; this.winner = winner || null; this.age = 0; this.script = this.beam = this.rope = null; this.fx = [];
    document.body.dataset.phase = phase;
    if (cut) cut.done(false);
  }
  // Plays one fight. beats = [{ by: 'champion' | 'challenger', move }] in order; onBeat(i) runs as each starts.
  // Resolves to true at the end, or false if something else took over the arena.
  play(script, winner, onBeat) {
    this.set('fight', winner);
    this.b.pending = false;
    const each = MOVE_TIME + (script.beats.length > 3 ? PAUSE : 0), end = script.beats.length - 1;
    const beats = script.beats.map((b, i) => ({ by: b.by, move: MOVES[b.move] || MOVES.charge, start: each * i, len: i === end ? FINISH : each, hit: 0 }));
    return new Promise((done) => { this.script = { beats, exit: EXITS[script.exit] || EXITS.toppled, at: -1, onBeat, done }; });
  }

  // ---------- one frame ----------
  spark(x, y, n, color, power = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (60 + Math.random() * 340) * power; this.fx.push({ t: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * power, life: 0.4 + Math.random() * 0.6, age: 0, c: typeof color === 'function' ? color() : color }); }
  }
  blow(target, attacker, big, ring) {
    const S = this.S, x = target.cx - target.side * S * 0.12, y = target.cy;
    const pick = () => { const p = attacker.pts[Math.floor(Math.random() * attacker.pts.length)]; return Math.random() < 0.4 || !p ? '#ffffff' : p.c; };
    this.spark(x, y, big ? 90 : 38, pick, big ? 1.5 : 1);
    this.fx.push({ t: 'flash', x, y, age: 0, life: 0.22, r: S * (big ? 0.75 : 0.42) });
    if (ring || big) this.fx.push({ t: 'ring', x, y: this.H * 0.94, age: 0, life: 0.7, r: S * (big ? 1.5 : 1.05) });
    this.shake = Math.max(this.shake, big ? 15 : 7);
    target.solid = Math.min(target.solid, 0.25);
    target.pts.forEach((p) => { const a = Math.random() * TAU, f = Math.random() * (big ? 20 : 12); p.vx += Math.cos(a) * f + target.side * 3; p.vy += Math.sin(a) * f; });
  }
  poses(dt) {
    const { W, S } = this, P = { a: {}, b: {} }, gap = Math.max(0.12, (W * 0.5 - S * 0.62) / S), sc = this.script;
    if (!sc) return P;
    const n = sc.beats.length - 1, end = sc.beats[n].start + sc.beats[n].len;
    let i = sc.beats.findIndex((b) => this.age < b.start + b.len);
    if (i < 0) i = n;
    if (i !== sc.at) { sc.at = i; sc.onBeat && sc.onBeat(i); }
    const b = sc.beats[i], last = i === n, tempo = clamp((this.age - b.start) / MOVE_TIME, 0, last ? 1.5 : 1); // the finish leaves time for the exit
    const by = b.by === 'champion' ? 'a' : 'b', to = by === 'a' ? 'b' : 'a', pose = b.move.at(clamp(tempo), gap);
    P[by] = pose.A; P[to] = pose.D;
    // Offsets are written as "toward the opponent" for A and "away" for D; both point the same way on screen.
    const dir = by === 'a' ? 1 : -1;
    for (const k of ['a', 'b']) { P[k] = { ...P[k], x: (P[k].x || 0) * dir, rot: (P[k].rot || 0) * dir }; }
    const from = this[by], target = this[to];
    while (b.hit < b.move.hits.length && tempo >= b.move.hits[b.hit]) {
      b.hit++;
      const big = last && b.hit === b.move.hits.length;
      this.blow(target, from, big, b.move.ring);
      if (big) this.slow = 0.45;
    }
    if (b.move.shot && tempo > b.move.shot[0] && tempo < b.move.shot[1]) {
      const k = (tempo - b.move.shot[0]) / (b.move.shot[1] - b.move.shot[0]), x = mix(from.cx, target.cx, k), y = this.cyBase - Math.sin(k * Math.PI) * S * 0.42;
      for (let n = 0; n < 5; n++) { const p = from.pts[Math.floor(Math.random() * from.pts.length)]; if (p) this.fx.push({ t: 'spark', x: x + (Math.random() - 0.5) * S * 0.12, y: y + (Math.random() - 0.5) * S * 0.12, vx: 0, vy: 0, life: 0.28, age: 0, c: p.c, size: 5 }); }
    }
    if (b.move.beam && tempo > b.move.beam[0] && tempo < b.move.beam[1]) this.beam = { from, target, k: Math.min(1, (tempo - b.move.beam[0]) / 0.07) }; else this.beam = null;
    if (b.move.rope && tempo > b.move.rope[0] && tempo < b.move.rope[2]) this.rope = { target, k: span(tempo, b.move.rope[0], b.move.rope[1]) }; else this.rope = null;
    if (last) {
      const blow = b.move.hits.at(-1) || 0.72;
      if (tempo > blow) {
        const v = clamp((tempo - blow) / (1.5 - blow)), out = sc.exit(v);
        P[to] = { ...out, x: (out.x || 0) * dir, rot: (out.rot || 0) * dir };
        if (!sc.out) { sc.out = true; if (!b.move.hits.length) { this.shake = 5; } if (out.burst) target.pts.forEach((p) => { const a = Math.random() * TAU, f = 4 + Math.random() * 13; p.vx += Math.cos(a) * f; p.vy += Math.sin(a) * f; }); }
        if (out.burst) target.gone = v;
      }
    }
    if (this.age >= end) { this.script = null; this.beam = this.rope = null; this.phase = 'over'; document.body.dataset.phase = 'over'; this.age = 0; this.spark(W / 2, this.H * 0.4, 120, () => (Math.random() < 0.5 ? '#eaff8f' : '#ffffff'), 1.4); sc.done(true); }
    return P;
  }
  draw() {
    if (!this.W) return;
    const t = performance.now(), real = Math.min(0.05, (t - (this.last || t)) / 1000); this.last = t;
    this.slow = Math.max(0, this.slow - real);
    const dt = real * (this.slow > 0 ? 0.22 : 1);
    this.age += dt;
    this.acc = Math.min(3, (this.acc || 0) + dt * 60);
    const steps = Math.floor(this.acc); this.acc -= steps; // springs run at 60 steps a second on any screen
    const g = this.cv.getContext('2d'), { W, H, D } = this, still = this.mq.matches;
    const S = this.S = Math.min(H * 0.86, W * 0.46), floor = H * 0.95, cyBase = this.cyBase = H * 0.51;
    const P = this.poses(dt), over = this.phase === 'over', fighting = this.phase === 'fight';
    g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    this.shake *= Math.pow(0.004, real);
    if (this.shake > 0.3 && !still) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    g.strokeStyle = '#164049'; g.lineWidth = 1;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.ellipse(W / 2, floor, W * 0.11 * i, H * 0.028 * i, 0, Math.PI, TAU); g.stroke(); }

    for (const which of ['b', 'a']) {
      const cl = this[which], p0 = P[which], won = (which === 'a') === (this.winner === 'champion'), gone = over && !won;
      const pose = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, a: 1, ...p0 };
      const sway = still || fighting ? 0 : Math.sin(t / 1500 + cl.side) * 0.35, cs = Math.cos(sway), sn = Math.sin(sway), bob = still ? 0 : Math.sin(t / 900 + cl.side) * 5;
      const grow = over && won ? 1.04 : 1, sc = S * grow;
      let cx = W / 2 + cl.side * W * 0.25 + pose.x * S, cy = cyBase + pose.y * S + bob;
      if (over && won) cx = still ? W / 2 : mix(W / 2 + cl.side * W * 0.25, W / 2, ease(this.age / 0.8));
      cl.cx = cx; cl.cy = cy;
      const flip = pose.flip ? -1 : 1, mx = pose.sx * cs * flip, my = pose.sy, cr = Math.cos(pose.rot), sr = Math.sin(pose.rot), drop = (1 - pose.sy) * 0.42;
      const place = (hx, hy) => { const x = hx * mx, y = (hy * my) + drop; return [cx + (x * cr - y * sr) * sc, cy + (x * sr + y * cr) * sc + (pose.sink || 0) * sc * 1.05]; };
      // The drawing fades in once the points have settled.
      const loose = pose.swarm || (pose.burst ? 1 : 0);
      const want = !cl.face || gone ? 0 : loose ? 0 : still || fighting || t - cl.born > 900 ? 1 : 0;
      cl.solid = still ? want : cl.solid + (want - cl.solid) * (1 - Math.pow(want > cl.solid ? (fighting ? 0.004 : 0.06) : 0.0001, dt));
      const foe = which === 'a' ? this.b : this.a, stiff = fighting ? 2.1 : 1;
      if (pose.sink) { g.save(); g.beginPath(); g.rect(-50, -50, W + 100, floor + 50); g.clip(); }

      if (cl.pending && !still) this.projector(g, cx, cy, sc, floor, t);
      const scan = cl.pending ? ((t / 1700) % 1.25) - 0.62 : 9;
      if (!(gone && !this.script && cl.solid === 0 && cl.hidden)) cl.pts.forEach((p) => {
        let [tx, ty] = place(p.hx + p.z * 0.16 * sn, p.hy);
        if (pose.swarm) { const a = p.ph + t / 260 * (0.6 + p.k * 6), r = (0.3 + (p.z + 0.5) * 0.36) * S; tx = mix(tx, foe.cx + Math.cos(a) * r, pose.swarm); ty = mix(ty, foe.cy + Math.sin(a) * r * 0.8, pose.swarm); }
        if (cl.pending && !still) { const row = Math.floor(p.hy * 26), jolt = Math.sin(row * 12.9 + Math.floor(t / 130) * 7.7); if (jolt > 0.965) tx += jolt * sc * 0.05; }
        if (p.x === null || still || this.snap) { p.x = tx; p.y = ty; }
        for (let n = 0; n < steps; n++) {
          if (pose.burst || gone) { p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.1; }
          else { p.vx = (p.vx + (tx - p.x) * p.k * stiff) * 0.8; p.vy = (p.vy + (ty - p.y) * p.k * stiff) * 0.8; }
          p.x += p.vx; p.y += p.vy;
        }
        let a = (gone ? 0 : pose.burst ? 1 - (cl.gone || 0) : 1) * pose.a * (1 - cl.solid * (fighting ? 0.8 : 0.92));
        let r = sc / 240 * (cl.dot + p.z) * (fighting ? 0.95 : 1), c = p.c;
        if (cl.pending) { const near = Math.abs(p.hy - scan); a *= near < 0.05 ? 1.25 : 0.42 + 0.34 * Math.sin(t / 420 + p.ph); if (near < 0.05) c = '#d8fff9'; }
        if (a <= 0.01) return;
        g.globalAlpha = Math.min(1, a * (0.72 + p.z * 0.5));
        g.fillStyle = c; g.fillRect(p.x, p.y, r, r);
      });
      if (cl.face && cl.solid > 0.01 && pose.a > 0.01) {
        const stamp = (q, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(q.cx, q.cy + q.sink); g.rotate(q.rot); g.translate(0, q.drop); g.scale(q.mx, q.my); g.drawImage(cl.face, -sc / 2, -sc / 2, sc, sc); g.restore(); };
        const now = { cx, cy, rot: pose.rot, mx, my, drop: drop * sc, sink: (pose.sink || 0) * sc * 1.05 }, old = cl.trail[0];
        // Fast moves leave afterimages.
        if (fighting && !still && old && Math.hypot(old.cx - cx, old.cy - cy) > S * 0.1) cl.trail.forEach((q, i) => i % 2 === 0 && stamp(q, 0.09 * (i + 1) * cl.solid * pose.a));
        stamp(now, cl.solid * pose.a);
        cl.trail.push(now); if (cl.trail.length > 6) cl.trail.shift();
      }
      if (pose.sink) g.restore();
    }
    if (this.beam) this.drawBeam(g, t);
    if (this.rope) this.drawRope(g, t);
    this.drawFx(g, dt);
    g.globalAlpha = 1; this.snap = false;
  }
  projector(g, cx, cy, sc, floor, t) {
    const w = sc * 0.46, top = cy - sc * 0.5, light = g.createLinearGradient(0, floor, 0, top);
    light.addColorStop(0, 'rgba(120,235,225,0.26)'); light.addColorStop(1, 'rgba(120,235,225,0)');
    g.globalAlpha = 0.8 + 0.2 * Math.sin(t / 70); g.fillStyle = light;
    g.beginPath(); g.moveTo(cx - w * 0.3, floor); g.lineTo(cx + w * 0.3, floor); g.lineTo(cx + w * 1.12, top); g.lineTo(cx - w * 1.12, top); g.fill();
    g.strokeStyle = '#9ff5ea';
    for (let i = 0; i < 3; i++) { const k = (t / 1500 + i / 3) % 1; g.globalAlpha = (1 - k) * 0.7; g.beginPath(); g.ellipse(cx, floor, w * (0.3 + k * 0.7), sc * 0.05 * (0.3 + k * 0.7), 0, 0, TAU); g.stroke(); }
    const y = cy + (((t / 1700) % 1.25) - 0.62) * sc;
    if (y > top && y < floor) { g.globalAlpha = 0.75; g.fillStyle = '#b8fff6'; g.fillRect(cx - w * 1.05, y, w * 2.1, 1.5); }
  }
  drawBeam(g, t) {
    const { from, target, k } = this.beam, dir = Math.sign(target.cx - from.cx), x0 = from.cx + dir * this.S * 0.3, x1 = mix(x0, target.cx, k), y = this.cyBase;
    for (const [w, a, c] of [[0.13, 0.2, '#eaff8f'], [0.06, 0.55, '#f4ffc2'], [0.022, 1, '#ffffff']]) { g.globalAlpha = a * (0.8 + 0.2 * Math.sin(t / 24)); g.strokeStyle = c; g.lineWidth = this.S * w * (0.9 + 0.2 * Math.sin(t / 31)); g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    if (k >= 1) this.spark(x1 - dir * this.S * 0.2, y, 2, '#f4ffc2', 0.7);
    g.lineWidth = 1;
  }
  drawRope(g, t) {
    const { target, k } = this.rope, S = this.S;
    g.strokeStyle = '#eaff8f'; g.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) { const r = mix(0.95, 0.4, k) * S; g.globalAlpha = 0.35 + 0.6 * k; g.beginPath(); g.ellipse(target.cx, target.cy + (i - 1.5) * S * 0.17, r, r * 0.22, 0.12 * Math.sin(t / 200 + i * 2), 0, TAU); g.stroke(); }
    g.lineWidth = 1;
  }
  drawFx(g, dt) {
    this.fx = this.fx.filter((f) => (f.age += dt) < f.life);
    for (const f of this.fx) {
      const k = f.age / f.life;
      if (f.t === 'spark') { f.vy += 620 * dt * (f.size ? 0 : 1); f.x += f.vx * dt; f.y += f.vy * dt; g.globalAlpha = 1 - k; g.fillStyle = f.c; const s = f.size || 3; g.fillRect(f.x, f.y, s, s); }
      else if (f.t === 'ring') { g.globalAlpha = (1 - k) * 0.8; g.strokeStyle = '#eaff8f'; g.lineWidth = 3 * (1 - k) + 0.5; g.beginPath(); g.ellipse(f.x, f.y, f.r * ease(k), f.r * ease(k) * 0.16, 0, 0, TAU); g.stroke(); g.lineWidth = 1; }
      else { const h = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); h.addColorStop(0, 'rgba(255,255,255,0.85)'); h.addColorStop(0.3, 'rgba(234,255,143,0.35)'); h.addColorStop(1, 'rgba(234,255,143,0)'); g.globalAlpha = 1 - k; g.fillStyle = h; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); }
    }
  }
}
