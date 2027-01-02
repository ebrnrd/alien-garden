// Draws the examples of the guide: a real plant that shows one sign, or the same plant in good health, seen from close by. Runs in the painter.
// Three plants stand for all others, chosen because they show the signs clearly (as in the guide of the slow test, prototype/home/guide.js).
import { Care, Case, CH, CW, FlowerPlan, Life, PlantView, pose, Signs, type GuideView, type Shape } from 'virtual:engine';

const CASE_WIDTH = 160; // the plant's canvas is wider
const PLANTS = { leafy: 'sign458', broad: 'sign335', cactus: 'sign199' };
const TOLERANCE = { light: 'medium', water: 'medium', temp: 'medium', hum: 'medium' };

export interface GuidePicture {
  on: keyof typeof PLANTS;
  /** Where to look */
  spot: 'all' | 'leaf' | 'tip' | 'top' | 'mould' | 'stem' | 'foot' | 'sap' | 'end' | 'airRoots' | 'root';
  /** What it shows: a sign, a mark that bad care leaves for good, or a plant about to die */
  sign?: string;
  care?: [setting: string, way: -1 | 1];
  weak?: boolean;
}
export interface GuideJob {
  guide: GuidePicture;
  /** The same plant at the same place, without the sign */
  healthy: boolean;
  /** Size of the picture in dots */
  W: number;
  H: number;
}

const shapes = new Map<string, Shape>();
function shapeOf(on: GuidePicture['on']) {
  const seed = PLANTS[on];
  if (!shapes.has(seed)) shapes.set(seed, Case.plant(seed));
  return shapes.get(seed)!;
}

type Far = (leaf: number, early: boolean) => boolean;
function make({ on, care: mistake, weak }: GuidePicture, px: number, far?: Far): GuideView {
  const p = shapeOf(on);
  const care = Care.make();
  const life = Life.make();
  if (mistake) Care.set(care, ...mistake, 0, true);
  if (weak) life.s = 0.42;
  const v = PlantView.create(new OffscreenCanvas(1, 1), p, p.plan, { rows: CH, px, t: 1, care, life, tol: TOLERANCE, far });
  v.fruit = 0;
  v.clear = true;
  FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan });
  Signs.attach(v);
  v.signs.S.still = true;
  v.ps = pose(v.p, 1, false);
  PlantView.awake.delete(v);
  return v;
}
function paint(v: GuideView, sign?: string) {
  Signs.alone(v, sign ? { [sign]: 1 } : {});
  v.hang = PlantView.hangs(v);
  PlantView.paint(v);
  if (sign === 'drop') {
    // The leaves it has lost lie on the ground
    v.fallen = v.list
      .filter((l) => l.shed && l.X > 0)
      .slice(0, 4)
      .map((l, i) => ({ map: l.map, coat: l.coat, x: l.X, y: v.SOIL - 2, a: i % 2 ? Math.PI : 0, k: 0.9, t: 0, down: 0 }));
    PlantView.paint(v);
  }
  PlantView.awake.delete(v);
}

// Preparing the leaves of a large plant takes longest by far. So the last few plants are kept: most signs are shown at the same place of the same plant
const KEPT = 2;
const kept = new Map<string, GuideView>();
function plant(key: string, making: () => GuideView): GuideView {
  const v = kept.get(key) ?? making();
  kept.delete(key);
  kept.set(key, v);
  for (const old of kept.keys()) if (kept.size > KEPT) kept.delete(old);
  return v;
}

/** The place to look at, in plant pixels */
function focus(v: GuideView, spot: GuidePicture['spot']): [number, number] {
  const { S } = v.signs;
  const middle = v.p.cx;
  const soil = v.SOIL / v.PX;
  if (spot === 'root') return [middle, soil + 17];
  if (spot === 'foot') return [middle, soil - 8];
  if (spot === 'mould' && S.spores.length) {
    const { x, y } = S.spores.find((a) => !a.l) ?? S.spores[0];
    return [x, y];
  }
  if (spot === 'stem' && S.anchors.length) {
    const { seg } = S.anchors.reduce((a, b) => (Math.abs(b.up - 0.55) < Math.abs(a.up - 0.55) ? b : a));
    return [(v.ps.ax[seg] + v.ps.ex[seg]) / 2, (v.ps.ay[seg] + v.ps.ey[seg]) / 2];
  }
  if (spot === 'end' && S.ends.length) {
    const { i } = S.ends[0].segs[0];
    return [v.ps.ex[i], v.ps.ey[i]];
  }
  const marks = spot === 'sap' ? S.wounds : spot === 'airRoots' ? S.places : [];
  if (marks.length) return [marks[0].x, marks[0].y + (spot === 'sap' ? 8 : 0)];
  const leaves = v.list.filter((l) => l.k > 0.3 && l.front);
  if (spot === 'all' || !leaves.length) return [middle, soil - 30];
  const long = (l: (typeof leaves)[number]) => l.map.reach * l.k;
  const high = Math.min(...leaves.map((l) => l.Y));
  const worth: typeof long = spot === 'top' ? (l) => long(l) - (l.Y - high) * 0.6 : long;
  const best = leaves.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  const far = long(best) * (spot === 'tip' ? 0.8 : 0.5);
  return [(best.X + Math.cos(best.A) * far) / v.PX, (best.Y + Math.sin(best.A) * far) / v.PX];
}

/** A small, quick picture of the plant says where to look, and which leaves come near that place, with the sign or without it */
const ROUGH = 3;
/** Where a leaf is, which way it points and how far it reaches, in plant pixels. i: its place among the plant's leaves, or among its first small ones */
interface Spot {
  i: number;
  x: number;
  y: number;
  a: number;
  reach: number;
}
function look(guide: GuidePicture) {
  const spots: Spot[][] = [[], []];
  const note = (v: GuideView) => {
    const early = v.all.length - v.list.length;
    [v.list, v.all.slice(0, early)].forEach((leaves, which) => leaves.forEach((l, i) => l.k > 0.02 && spots[which].push({ i, x: l.X / ROUGH, y: l.Y / ROUGH, a: l.A, reach: l.map.reach / ROUGH })));
  };
  const healthy = make({ on: guide.on, spot: guide.spot }, ROUGH);
  paint(healthy);
  note(healthy);
  const v = guide.care || guide.weak ? make(guide, ROUGH) : healthy;
  paint(v, guide.sign);
  note(v);
  return { at: focus(v, guide.spot), spots };
}
const looks = new Map<string, ReturnType<typeof look>>();

export function guidePicture({ guide, healthy, W, H }: GuideJob): OffscreenCanvas {
  // So much of the plant is seen: 100 x 75 of its pixels, or half of that from close by. Never more than there is
  const near = guide.spot === 'all' ? 1 : 2;
  const px = Math.max(near * Math.min(W / 100, H / 75), W / CASE_WIDTH, H / CH);
  const name = JSON.stringify(guide);
  if (!looks.has(name)) looks.set(name, look(guide));
  const { at, spots } = looks.get(name)!;
  const left = Math.round(Math.max(0, Math.min(Math.round(CW * px) - W, at[0] * px - W / 2)));
  const top = Math.round(Math.max(0, Math.min(Math.round(CH * px) - H, at[1] * px - H / 2)));
  // A leaf is near if any part of it may be in the picture. It bends and has a width, so there is some room around its middle line
  const out = (from: number, size: number, x: number) => Math.max(0, from / px - x, x - (from + size) / px);
  const isNear = ({ x, y, a, reach }: Spot) => [0, 0.2, 0.4, 0.6, 0.8, 1].some((k) => Math.hypot(out(left, W, x + Math.cos(a) * reach * k), out(top, H, y + Math.sin(a) * reach * k)) < reach * 0.4 + 4);
  const seen = spots.map((list) => new Set(list.filter(isNear).map((l) => l.i)));
  const mistaken = !healthy && (guide.care || guide.weak);
  const key = [guide.on, px, ...seen.map((x) => [...x].sort((a, b) => a - b).join(' ')), mistaken ? name : ''].join('|');
  const making = () => make(mistaken ? guide : { on: guide.on, spot: guide.spot }, px, (i, early) => !seen[early ? 1 : 0].has(i));
  // A plant that has lost leaves is not used again
  const v = guide.sign === 'drop' && !healthy ? making() : plant(key, making);
  paint(v, healthy ? undefined : guide.sign);
  const canvas = new OffscreenCanvas(W, H);
  canvas.getContext('2d')!.drawImage(v.canvas, -left, -top);
  return canvas;
}
