// Draws the examples of the guide: a real plant that shows one sign, or the same plant in good health, seen from close by. Runs in the painter.
// Three plants stand for all others, chosen because they show the signs clearly (as in the guide of the slow test, prototype/home/guide.js).
import { Care, Case, CH, FlowerPlan, Life, PlantView, pose, Signs, type GuideView, type Shape } from 'virtual:engine';

const CASE_WIDTH = 160; // the plant's canvas is wider
const PLANTS = { leafy: 'sign458', broad: 'sign335', cactus: 'sign199' };
const TOLERANCE = { light: 'medium', water: 'medium', temp: 'medium', hum: 'medium' };

export interface GuidePicture {
  on: keyof typeof PLANTS;
  /** Where to look */
  spot: 'all' | 'leaf' | 'tip' | 'old' | 'top' | 'mould' | 'stem' | 'foot' | 'root';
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

function draw({ on, sign, care: mistake, weak }: GuidePicture, healthy: boolean, px: number): GuideView {
  const p = shapeOf(on);
  const care = Care.make();
  const life = Life.make();
  if (!healthy && mistake) Care.set(care, ...mistake, 0, true);
  if (!healthy && weak) life.s = 0.42;
  const v = PlantView.create(new OffscreenCanvas(1, 1), p, p.plan, { rows: CH, px, t: 1, care, life, tol: TOLERANCE });
  v.fruit = 0;
  v.clear = true;
  FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan });
  Signs.attach(v);
  v.signs.S.still = true;
  if (!healthy && sign) Signs.alone(v, { [sign]: 1 });
  v.ps = pose(v.p, 1, false);
  v.hang = PlantView.hangs(v);
  PlantView.paint(v);
  if (!healthy && sign === 'drop') {
    // The leaves it has lost lie on the ground
    v.fallen = v.list
      .filter((l) => l.shed && l.X > 0)
      .slice(0, 4)
      .map((l, i) => ({ map: l.map, coat: l.coat, x: l.X, y: v.SOIL - 2, a: i % 2 ? Math.PI : 0, k: 0.9, t: 0, down: 0 }));
    PlantView.paint(v);
  }
  PlantView.awake.delete(v);
  return v;
}

/** The place to look at, in dots of the whole picture */
function focus(v: GuideView, spot: GuidePicture['spot']): [number, number] {
  const { S } = v.signs;
  const px = v.PX;
  const middle = v.p.cx * px;
  if (spot === 'root') return [middle, v.SOIL + 17 * px];
  if (spot === 'foot') return [middle, v.SOIL - 8 * px];
  if (spot === 'mould' && S.spores.length) {
    const { x, y } = S.spores.find((a) => !a.l) ?? S.spores[0];
    return [x * px, y * px];
  }
  if (spot === 'stem' && S.anchors.length) {
    const { seg } = S.anchors.reduce((a, b) => (Math.abs(b.up - 0.55) < Math.abs(a.up - 0.55) ? b : a));
    return [((v.ps.ax[seg] + v.ps.ex[seg]) / 2) * px, ((v.ps.ay[seg] + v.ps.ey[seg]) / 2) * px];
  }
  const leaves = v.list.filter((l) => l.k > 0.3 && l.front);
  if (spot === 'all' || !leaves.length) return [middle, v.SOIL - 30 * px];
  const long = (l: (typeof leaves)[number]) => l.map.reach * l.k;
  const high = Math.min(...leaves.map((l) => l.Y));
  const worth: typeof long = spot === 'old' ? (l) => (l.age ?? 0) * 60 + long(l) : spot === 'top' ? (l) => long(l) - (l.Y - high) * 0.6 : long;
  const best = leaves.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  const far = long(best) * (spot === 'tip' ? 0.8 : 0.5);
  return [best.X + Math.cos(best.A) * far, best.Y + Math.sin(best.A) * far];
}

export function guidePicture({ guide, healthy, W, H }: GuideJob): OffscreenCanvas {
  // So much of the plant is seen: 100 x 75 of its pixels, or half of that from close by. Never more than there is
  const near = guide.spot === 'all' ? 1 : 2;
  const px = Math.max(near * Math.min(W / 100, H / 75), W / CASE_WIDTH, H / CH);
  const ill = draw(guide, false, px);
  const shown = healthy ? draw(guide, true, px) : ill;
  const [x, y] = focus(ill, guide.spot);
  const canvas = new OffscreenCanvas(W, H);
  canvas.getContext('2d')!.drawImage(shown.canvas, -Math.round(Math.max(0, Math.min(shown.W - W, x - W / 2))), -Math.round(Math.max(0, Math.min(shown.H - H, y - H / 2))));
  return canvas;
}
