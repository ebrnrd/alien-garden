// The climate of a case, on its glass and in its air. It shows what the player has set, never what the plant wants; in the middle of a setting nothing shows.
//   cold    frost grows in from the edges      hot   the air above the soil shimmers, and the plant in it; thin streaks rise behind it
//   humid   drops on the glass, one runs down now and then      dry   dust hangs in the air
// The light is the sky's (sky.ts). Brought over from prototype/shared/climate.js, for a case of any shape and in the new colours.
//   const climate = new Climate(seed);  climate.behind, .glass, .air, .lens: attach them to canvases, in this order from back to front; the lens belongs into the plant's picture
//   climate.fit({ ... }) for its size, climate.to(settings), climate.show(plant), climate.run(on): only the case in front moves
// Everything is laid out in plant pixels, so it can be drawn again with more dots for looking closer.
import { GROUND, LeafDeco, LeafRender, type View } from 'virtual:engine';
import { colour } from '../design/measure.ts';
import { isCalm } from '../design/motion.ts';
import type { Settings } from '../game/settings.ts';
import { CASE_HEIGHT, CASE_WIDTH, dots } from './pictures.ts';

const limit = (x: number) => Math.max(0, Math.min(1, x));
/** How strong each one is, 0 to 1 */
const STRENGTH = {
  cold: (s: Settings) => limit((11 - s.temperature) / 31), // all of it at the lowest setting, −20°
  hot: (s: Settings) => limit((s.temperature - 29) / 11),
  damp: (s: Settings) => limit((s.humidity - 60) / 40),
  dry: (s: Settings) => limit((40 - s.humidity) / 40),
};
type Kind = keyof typeof STRENGTH;
const KINDS = Object.keys(STRENGTH) as Kind[];
const STEPS = 48; // the glass is only drawn again when one of them has moved by this part
const DARK = 35; // with less light than this the sky is dark: what flies in front of it needs another colour

function chance(seed: number) {
  let a = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- frost: lines that grow in from the edges. Each begins as a few that zigzag toward each other and go on as one, which may split again. No two alike
/** from, to: how cold it has to be before it freezes, at its start and at its end */
interface Crack {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  from: number;
  to: number;
}
function cracks(w: number, h: number, R: () => number): Crack[] {
  const out: Crack[] = [];
  const zigzag = (x0: number, y0: number, x1: number, y1: number, from: number, to: number, step: number, wild: number) => {
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    const n = Math.max(2, Math.round(long / step));
    const [nx, ny] = [-(y1 - y0) / long, (x1 - x0) / long];
    let [x, y, side] = [x0, y0, R() < 0.5 ? 1 : -1];
    for (let k = 1; k <= n; k++) {
      const u = k === n ? 1 : (k + 0.5 * (R() - 0.5)) / n;
      const off = k === n ? 0 : side * wild * (0.4 + 1.2 * R());
      const [X, Y] = [x0 + (x1 - x0) * u + nx * off, y0 + (y1 - y0) * u + ny * off];
      out.push({ x0: x, y0: y, x1: X, y1: Y, from: from + ((to - from) * (k - 1)) / n, to: from + ((to - from) * k) / n });
      [x, y, side] = [X, Y, -side];
    }
  };
  const all = 2 * (w + h);
  /** A place on the edge, and the way in from there */
  const edge = (at: number) => {
    let q = (at + all) % all;
    if (q < w) return [q, 0, 0, 1];
    if ((q -= w) < h) return [w, q, -1, 0];
    if ((q -= h) < w) return [w - q, h, 0, -1];
    return [0, h - (q - w), 1, 0];
  };
  const many = Math.round(all / 14.5);
  for (let i = 0; i < many; i++) {
    const at = ((i + R()) / many) * all;
    const [x, y, dx, dy] = edge(at);
    const size = CASE_WIDTH * (0.45 + 1.25 * R() ** 1.7);
    const slant = (R() - 0.5) * 2;
    const step = 1.3 + 2.1 * R();
    const wild = step * (0.2 + 0.25 * R());
    const from = 0.08 + 0.5 * R();
    const deep = size * (0.02 + 0.03 * R());
    const [jx, jy] = [x + (dx - dy * slant) * deep, y + (dy + dx * slant) * deep];
    const feet = R() < 0.2 ? 2 : R() < 0.55 ? 3 : 4;
    const wide = size * (0.04 + 0.05 * R());
    const on = size * (0.03 + 0.06 * R());
    const turn = slant + (R() - 0.5) * 0.8;
    const [ex, ey] = [jx + (dx - dy * turn) * on, jy + (dy + dx * turn) * on];
    for (let f = 0; f < feet; f++) {
      const [a, b] = edge(at + wide * ((f + 0.7 * (R() - 0.5)) / (feet - 1) - 0.5));
      zigzag(a, b, jx, jy, from, from + 0.15, step, wild);
    }
    zigzag(jx, jy, ex, ey, from + 0.15, from + 0.32, step, wild);
    if (R() < 0.4)
      for (const way of [-1, 1]) {
        const bend = turn + way * (0.5 + 0.7 * R());
        const long = on * (0.25 + 0.4 * R());
        zigzag(ex, ey, ex + (dx - dy * bend) * long, ey + (dy + dx * bend) * long, from + 0.32, from + 0.42, step, wild);
      }
  }
  return out;
}

interface Bead {
  x: number;
  y: number;
  r: number;
  from: number;
}
function beads(w: number, h: number, R: () => number): Bead[] {
  const out: Bead[] = [];
  const many = Math.round((w * h) / 140);
  for (let i = 0; i < many * 3 && out.length < many; i++) {
    const r = 0.3 + 1.1 * R() ** 3;
    const [x, y] = [R() * w, R() * (h - r)];
    if (out.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 0.75)) out.push({ x, y, r, from: 0.05 + 0.6 * R() });
  }
  return out;
}

interface Fit {
  /** Size of the glass, and width of the plant's picture in it, in CSS pixels */
  width: number;
  height: number;
  picture: number;
  /** How many times as many dots, for looking closer */
  times: number;
}
type Layer = 'behind' | 'glass' | 'air';

export class Climate {
  #seed: number;
  #layers: Partial<Record<Layer, HTMLCanvasElement>> = {};
  #lens: HTMLCanvasElement | undefined;
  #fit: Fit | undefined;
  /** Dots per plant pixel; size of the glass in dots */
  #unit = 1;
  #W = 0;
  #H = 0;
  /** Size of the glass in plant pixels, and where the soil begins */
  #w = 0;
  #h = 0;
  #soil = 0;
  #goal: Record<Kind, number> = { cold: 0, hot: 0, damp: 0, dry: 0 };
  #now: Record<Kind, number> | undefined;
  #light = 50;
  #plant: View | undefined;
  #on = false;
  #frame = 0;
  #last = 0;
  #time = 0;
  #shown = '';
  #cracks: Crack[] | undefined;
  #beads: Bead[] | undefined;
  #ice: { rime: Float32Array; lines: Float32Array } | undefined;
  #specks: { x: number; y: number; way: number; pace: number; size: number; far: boolean; from: number }[] = [];
  #streaks: { x: number; at: number; long: number; pace: number; phase: number; from: number }[] = [];
  #runs: { x: number; y: number; r: number; pace: number; tail: { x: number; y: number; at: number }[] }[] = [];

  constructor(seed: number) {
    this.#seed = seed;
  }

  // ---- its canvases
  #hang = (name: Layer) => (canvas: HTMLCanvasElement) => {
    this.#layers[name] = canvas;
    this.#resize();
    return () => {
      delete this.#layers[name];
      if (!Object.keys(this.#layers).length) cancelAnimationFrame(this.#frame);
    };
  };
  behind = this.#hang('behind');
  glass = this.#hang('glass');
  air = this.#hang('air');
  lens = (canvas: HTMLCanvasElement) => {
    this.#lens = canvas;
    this.#wake();
    return () => {
      if (this.#lens === canvas) this.#lens = undefined;
    };
  };

  // ---- what it is told
  fit(fit: Fit) {
    const old = this.#fit;
    this.#fit = fit;
    const { size, across } = dots(fit.picture);
    this.#unit = (across / CASE_WIDTH) * fit.times;
    this.#W = Math.ceil(fit.width / size) * fit.times;
    this.#H = Math.ceil(fit.height / size) * fit.times;
    // More dots, but everything stays where it is
    if (!old || old.width !== fit.width || old.height !== fit.height || old.picture !== fit.picture) this.#layOut();
    this.#ice = undefined;
    this.#resize();
  }
  #layOut() {
    [this.#w, this.#h] = [this.#W / this.#unit, this.#H / this.#unit];
    this.#soil = this.#h - (CASE_HEIGHT - GROUND);
    const [w, low] = [this.#w, this.#soil - 6];
    const R = chance(this.#seed);
    this.#cracks = this.#beads = undefined;
    this.#runs = [];
    const area = (w * low) / (CASE_WIDTH * GROUND);
    this.#specks = Array.from({ length: Math.round(150 * area) }, () => ({ x: R() * w, y: R() * low, way: R() * 6.3, pace: 0.3 + 0.5 * R(), size: R() < 0.3 ? 1.3 : 0.9, far: R() < 0.5, from: 0.9 * R() }));
    const many = Math.round(w / 9);
    this.#streaks = Array.from({ length: many }, (_, i) => ({ x: ((i + 0.2 + 0.6 * R()) / many) * w, at: R(), long: 16 + 30 * R(), pace: 7 + 7 * R(), phase: R() * 6.3, from: 0.8 * R() }));
  }
  #resize() {
    if (!this.#fit) return;
    const { size } = dots(this.#fit.picture);
    for (const canvas of Object.values(this.#layers)) {
      if (canvas.width !== this.#W || canvas.height !== this.#H) [canvas.width, canvas.height] = [this.#W, this.#H];
      canvas.style.width = `${(this.#W / this.#fit.times) * size}px`;
      canvas.style.height = `${(this.#H / this.#fit.times) * size}px`;
    }
    this.#shown = '';
    this.#wake();
  }
  to(settings: Settings) {
    this.#light = settings.light;
    for (const kind of KINDS) this.#goal[kind] = STRENGTH[kind](settings);
    this.#now ??= { ...this.#goal };
    this.#wake();
  }
  /** The plant that shimmers in the heat */
  show(plant: View | undefined) {
    this.#plant = plant;
    this.#wake();
  }
  run(on: boolean) {
    this.#on = on;
    this.#wake();
  }

  // ---- drawing. It rests as long as nothing moves
  #wake() {
    if (this.#frame || !this.#now || !this.#fit) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(this.#step);
  }
  #step = (at: number) => {
    this.#frame = 0;
    const now = this.#now!;
    const passed = Math.max(0, Math.min(0.1, (at - this.#last) / 1000));
    this.#last = at;
    const moves = this.#on && !isCalm();
    const part = moves ? 1 - Math.exp(-passed * 5) : 1;
    let settled = true;
    for (const kind of KINDS) {
      const far = this.#goal[kind] - now[kind];
      now[kind] = Math.abs(far) < 0.01 ? this.#goal[kind] : now[kind] + far * part;
      settled &&= now[kind] === this.#goal[kind];
    }
    if (moves) this.#time += passed;
    this.#paintGlass();
    this.#paintBehind();
    this.#paintAir(moves ? passed : 0);
    this.#paintLens(moves);
    if (!settled || (moves && (now.hot || now.dry || this.#wet || this.#runs.length))) this.#frame = requestAnimationFrame(this.#step);
  };
  /** Drops freeze */
  get #wet() {
    return this.#now!.damp * (1 - this.#now!.cold);
  }

  /** Frost and drops: only when a setting has moved them */
  #paintGlass() {
    const context = this.#layers.glass?.getContext('2d');
    if (!context) return;
    const [cold, wet] = [this.#now!.cold, this.#wet].map((x) => Math.round(x * STEPS) / STEPS);
    const shown = `${cold}/${wet}`;
    if (shown === this.#shown) return;
    this.#shown = shown;
    const [W, H, u] = [this.#W, this.#H, this.#unit];
    if (!cold && !wet) return context.clearRect(0, 0, W, H);
    const { SCREENS, LEVELS, ink } = LeafRender;
    const { n, t } = SCREENS.dither;
    const image = context.createImageData(W, H);
    const pixels = new Uint32Array(image.data.buffer);
    if (wet) {
      const [rim, edge, inside] = [ink(colour('drop')), ink(colour('white')), ((0x55 << 24) | (ink(colour('drop')) & 0xffffff)) >>> 0];
      const { times } = this.#fit!;
      this.#beads ??= beads(this.#w, this.#soil - 5, chance(this.#seed + 100));
      for (const bead of this.#beads) {
        if (wet <= bead.from) continue;
        const [x0, y0, r] = [bead.x * u, bead.y * u, bead.r * u * limit((wet - bead.from) / 0.35 + 0.25)];
        if (r < 0.5 * times) continue;
        for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(H - 1, y0 + r); y++)
          for (let x = Math.max(0, Math.floor(x0 - r)); x <= Math.min(W - 1, x0 + r); x++) {
            const [a, b] = [x - x0, y - y0];
            const far = Math.hypot(a, b);
            if (far > r) continue;
            const glint = r > 2.5 * times && Math.hypot(a + r * 0.35, b + r * 0.35) < r * 0.26;
            pixels[y * W + x] = far > r - 1.2 * times ? (a + b > -r * 0.3 ? rim : edge) : glint ? edge : inside;
          }
      }
    }
    if (cold) {
      const [rime, line] = [ink(colour('white')), ink(colour('frost'))];
      const ice = (this.#ice ??= this.#freeze());
      for (let y = 0, o = 0; y < H; y++)
        for (let x = 0; x < W; x++, o++) {
          if (ice.lines[o] < cold) {
            pixels[o] = line;
            continue;
          }
          const much = (cold * 0.85 - ice.rime[o]) * 0.9;
          if (much > 0 && t[Math.round(Math.min(0.55, much) * LEVELS) * n * n + (y % n) * n + (x % n)]) pixels[o] = rime;
        }
    }
    context.putImageData(image, 0, 0);
  }
  /** For every dot how cold it has to be before it freezes */
  #freeze() {
    const [W, H, u, { times }] = [this.#W, this.#H, this.#unit, this.#fit!];
    const rime = new Float32Array(W * H);
    const lines = new Float32Array(W * H).fill(9);
    const deep = CASE_WIDTH * 0.15;
    // The rime is soft: worked out for every second dot when there are twice as many
    for (let y = 0; y < H; y += times)
      for (let x = 0; x < W; x += times) {
        const [X, Y] = [x / u, y / u];
        const [a, b] = [Math.min(X, this.#w - X) / deep, Math.min(Y, this.#h - Y) / deep];
        const value = ((a * b) / (a + b + 0.01)) * 1.5 + 0.5 * LeafDeco.noise(X / 8 + 3, Y / 8 + 3, 41);
        for (let j = y; j < Math.min(H, y + times); j++) rime.fill(value, j * W + x, j * W + Math.min(W, x + times));
      }
    this.#cracks ??= cracks(this.#w, this.#h, chance(this.#seed + 200));
    for (const { x0, y0, x1, y1, from, to } of this.#cracks) {
      const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * u) || 1;
      for (let q = 0; q <= steps; q++) {
        const [x, y] = [Math.round((x0 + ((x1 - x0) * q) / steps) * u), Math.round((y0 + ((y1 - y0) * q) / steps) * u)];
        const value = from + ((to - from) * q) / steps;
        for (let j = Math.max(0, y); j < Math.min(H, y + times); j++) for (let i = Math.max(0, x); i < Math.min(W, x + times); i++) lines[j * W + i] = Math.min(lines[j * W + i], value);
      }
    }
    return { rime, lines };
  }

  #clear(name: Layer) {
    const context = this.#layers[name]?.getContext('2d');
    context?.clearRect(0, 0, this.#W, this.#H);
    return context;
  }
  /** Heat: thin streaks that rise from the soil, behind the plant */
  #paintBehind() {
    const context = this.#clear('behind');
    const { hot } = this.#now!;
    if (!context || !hot) return;
    const [u, { times }] = [this.#unit, this.#fit!];
    context.fillStyle = colour(this.#light < DARK ? 'warm-grey' : 'dusk');
    const { SCREENS, LEVELS } = LeafRender;
    const { n, t } = SCREENS.dither;
    for (const { x, at, long, pace, phase, from } of this.#streaks) {
      const strength = limit((hot - from) / 0.2);
      if (!strength) continue;
      const way = this.#soil + long;
      const low = way - ((at * way + this.#time * pace) % way);
      for (let j = 0; j < long * u; j += times) {
        const y = low - long + j / u;
        if (y < 0 || y > this.#soil + 2) continue;
        const X = Math.round(((x + 1.6 * Math.sin(y * 0.28 + phase + this.#time * 1.4)) * u) / times);
        const Y = Math.round((y * u) / times);
        // Thinner toward both ends, dot by dot
        const much = strength * Math.sin((Math.PI * j) / (long * u));
        if (t[Math.round(Math.min(1, much) * LEVELS) * n * n + (Y % n) * n + (((X % n) + n) % n)]) context.fillRect(X * times, Y * times, times, times);
      }
    }
  }
  /** Dust, and drops that run down */
  #paintAir(passed: number) {
    const context = this.#clear('air');
    if (!context) return;
    const [u, { times }, { dry }, wet] = [this.#unit, this.#fit!, this.#now!, this.#wet];
    const low = this.#soil - 6;
    if (dry) {
      const dark = this.#light < DARK;
      const [near, far] = dark ? [colour('dust-dark'), colour('dust-dark')] : [colour('dust'), colour('dust-far')];
      for (const speck of this.#specks) {
        speck.way += Math.sin(this.#time * speck.pace + speck.x * 0.1) * 0.9 * passed;
        speck.x = (speck.x + (Math.cos(speck.way) * 3 + 1.2) * speck.pace * passed + this.#w) % this.#w;
        speck.y = (speck.y + Math.sin(speck.way) * 2.4 * speck.pace * passed + low) % low;
        if (speck.from > dry) continue;
        const size = Math.max(times, Math.round(speck.size * u));
        context.fillStyle = speck.far ? far : near;
        context.fillRect(Math.round(speck.x * u), Math.round(speck.y * u), size, size);
      }
    }
    const end = this.#soil - 5;
    if (wet > 0.35 && Math.random() < passed * 0.22 * wet) this.#runs.push({ x: (0.04 + 0.92 * Math.random()) * this.#w, y: Math.random() * this.#soil * 0.4, r: 0.45 + 0.3 * Math.random(), pace: 0, tail: [] });
    if (!this.#runs.length) return;
    context.fillStyle = colour('drop');
    for (const run of this.#runs) {
      // It stops and goes on, and never runs quite straight
      if (Math.random() < passed * 1.5) run.pace = Math.random();
      run.y += (4 + 46 * run.pace) * passed;
      if (Math.random() < passed * 3) run.x += Math.round(Math.random() * 2 - 1) * 0.5;
      if (run.y < end && run.y - (run.tail.at(-1)?.y ?? 0) > 1.75) run.tail.push({ x: run.x, y: run.y, at: this.#time });
      run.tail = run.tail.filter(({ at }) => this.#time - at < 5);
      for (const { x, y, at } of run.tail) context.fillRect(Math.round(x * u), Math.round(y * u), times, Math.max(times, Math.round(1.2 * u * (1 - (this.#time - at) / 5))));
      if (run.y >= end) continue;
      const r = run.r * u;
      for (let j = -Math.round(r); j <= r; j++) {
        const half = Math.round(Math.sqrt(Math.max(0, r * r - j * j)));
        context.fillRect(Math.round(run.x * u) - half, Math.round(run.y * u) + j, 2 * half + 1, 1);
      }
    }
    this.#runs = this.#runs.filter((run) => run.y < end || run.tail.length);
  }
  /** The plant in the shimmering air: its picture, every row a little to the side. The part of the real one that is shown here is hidden (--covered) */
  #paintLens(moves: boolean) {
    const lens = this.#lens;
    if (!lens) return;
    const plant = this.#plant;
    const { hot } = this.#now!;
    const cover = (part: number) => lens.parentElement?.style.setProperty('--covered', `${part * 100}%`);
    if (!plant || !hot || !moves) {
      if (lens.width > 1) [lens.width, lens.height] = [1, 1];
      return cover(0);
    }
    const { canvas, W, H, PX } = plant;
    if (lens.width !== W || lens.height !== H) [lens.width, lens.height] = [W, H];
    const context = lens.getContext('2d')!;
    context.clearRect(0, 0, W, H);
    const end = Math.round((GROUND - 3) * PX);
    const band = 2 * this.#fit!.times;
    for (let y = 0; y < end; y += band) {
      const up = (end - y) / PX;
      const much = hot * Math.min(1, up / 14) * (0.55 + 0.45 * Math.max(0, 1 - up / 130));
      const aside = Math.round(much * PX * (0.75 * Math.sin(up * 0.55 - this.#time * 2.6) + 0.5 * Math.sin(up * 0.23 - this.#time * 1.8 + 1.3)));
      const high = Math.min(band, end - y);
      context.drawImage(canvas, 0, y, W, high, aside, y, W, high);
    }
    cover(end / H);
  }
}
