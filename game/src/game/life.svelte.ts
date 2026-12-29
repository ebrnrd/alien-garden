// The living plants of the cases: how time and care change them (the rules of the slow test, shared/case.js), and the picture of each one that can move.
// The care rules need the picture too, because a plant loses the leaves it really has.
//   prepare(cases, first): makes missing pictures, one at a time;  living.get(id): the picture of a plant, once it is there
//   pass(c, to): the plant lives until that moment. 'grown' or 'dead' when it stops;  show(cases): the pictures follow
import { Case, Grade, Kinds, Life as Rules, Past, PlantView, pose, Signs, type CaseLife, type Shape, type View } from 'virtual:engine';
import { SvelteMap } from 'svelte/reactivity';
import { CASE_WIDTH, dots } from '../engine/pictures.ts';
import { DAY, HOUR, newDay, type Plant, type PlantCase } from './game.svelte.ts';
import { speciesOf } from './planets.ts';
import { wetness } from './settings.ts';

Case.week(); // before anything lives: drying and fading as in the slow test

const FRUIT = 0.2; // this part of the days goes into fruit, if the plant bears any

/** The picture of a living plant */
export class Living {
  /** Counts up whenever the plant looks different, for copies such as the small cases */
  changes = $state(0);
  /** How wet its soil looks, in 40 steps */
  wet = $state(0);
  shown = { t: -1, f: -1, strength: -1, care: -1 };
  constructor(
    readonly shape: Shape,
    readonly view: View,
    readonly px: number,
  ) {}
}
export const living = new SvelteMap<number, Living>();
const lives = new Map<number, CaseLife>();
const shapes = new Map<number, Shape>();

// ---- how large the pictures are, and when not to disturb
let px = 0;
let isBusy = () => false;
/** width: of a plant's picture in CSS pixels. busy: true while a finger is on the page, so inventing a plant doesn't make it stumble */
export function fit(width: number, busy: () => boolean) {
  px = dots(width).across / CASE_WIDTH;
  isBusy = busy;
}

// ---- lives
const knobs = (c: PlantCase) => ({ temp: c.settings.temperature, light: c.settings.light, hum: c.settings.humidity, soil: c.settings.soil });
function lifeOf(c: PlantCase, plant: Plant): CaseLife {
  let k = lives.get(plant.id);
  if (!k) {
    k = Case.make(true);
    Object.assign(k.set, knobs(c));
    k.air.water = c.water;
    if (plant.life) {
      Object.assign(k.air, $state.snapshot(plant.air));
      k.plant = Case.unpack($state.snapshot(plant.life));
    } else Case.sow(k, plant.key, plant.id);
    lives.set(plant.id, k);
  }
  return k;
}
/** What the species wants, and how long it takes with good care: a little less than its days, so it is grown before the last one ends */
function prepared(plant: Plant, shape: Shape) {
  if (shape.wants) return shape;
  const { planet, days } = speciesOf(plant.key);
  const kin = shape.kin ?? shape;
  const all = (days - 0.1) * Case.SPEED;
  const growing = shape.uplan.none ? 1 : 1 - FRUIT;
  shape.wants = Kinds.wants(plant.key, planet.kind, kin, planet.range);
  shape.days = { grow: all * growing, fruit: all * FRUIT, fade: Math.min(Rules.times(kin.gen, plant.key).fade, Rules.DAYS.herb.fade) };
  return shape;
}
export function pass(c: PlantCase, to: number): 'grown' | 'dead' | undefined {
  const plant = c.plant!;
  const { shape, view } = living.get(plant.id)!;
  const wants = shape.wants!;
  const k = lifeOf(c, plant);
  const q = k.plant;
  // The examples of a new game were looked after perfectly until now
  if (plant.example && !plant.hours) {
    c.settings = { temperature: wants.temp, light: wants.light, humidity: wants.hum, soil: wants.soil };
    plant.days[0] = newDay(c);
    Object.assign(k.air, wants);
  }
  Object.assign(k.set, knobs(c));
  while (to > plant.last) {
    const end = plant.planted + plant.days.length * DAY;
    const ms = Math.max(1, Math.min(to - plant.last, end - plant.last, HOUR));
    if (plant.example && plant.example > plant.last) k.air.water = wants.water;
    Case.live(k, shape, view, ms / HOUR);
    plant.last += ms;
    plant.hours = q.hours;
    c.water = k.air.water;
    q.log.splice(0, q.log.length - 1); // the diary is kept here, not by the rules
    const day = plant.days.at(-1)!;
    const well = q.life.s * Math.max(0, 1 - Case.harm(k, shape) / Rules.LIMIT);
    day.care = ((day.measured ? day.care * day.measured : 0) + well * ms) / (day.measured + ms);
    day.measured += ms;
    day.after = { ...c.settings };
    day.water = wetness(c.water);
    const over = q.life.dead ? 'dead' : Case.grown(q, shape, view) ? 'grown' : undefined;
    if (over || plant.last >= end) day.mark = Past.mark(q);
    view.t = q.t;
    view.fruit = q.f;
    if (q.life.s < 1) view.ps = pose(view.p, view.t, false);
    if (over) return over;
    if (plant.last >= end) plant.days.push(newDay(c));
  }
}
/** Water is felt at once, everything else after a while */
export function feelWater(c: PlantCase) {
  const k = lifeOf(c, c.plant!);
  const picture = living.get(c.plant!.id);
  k.air.water = c.water;
  if (!picture) return;
  Case.sense(k, picture.shape);
  Case.trouble(k, picture.shape, 0);
  Signs.follow(picture.view, k.plant.signs);
  show([c]);
}
export function result(plant: Plant) {
  const q = lives.get(plant.id)!.plant;
  const { tol } = living.get(plant.id)!.shape.gen;
  return { letter: Grade.of(q, tol).all, quality: Grade.points(q, tol).all };
}
/** Writes its life into the game's data, for saving */
export function keep(c: PlantCase) {
  const plant = c.plant!;
  const k = lives.get(plant.id);
  if (!k) return;
  plant.life = Case.pack(k.plant);
  plant.air = { ...k.air };
  const day = plant.days.at(-1);
  if (day && c.stage === 'growing') day.mark = Past.mark(k.plant);
}
export function forget(plant: Plant) {
  const picture = living.get(plant.id);
  if (picture) PlantView.awake.delete(picture.view);
  living.delete(plant.id);
  lives.delete(plant.id);
  shapes.delete(plant.id);
}
export function forgetAll() {
  for (const { view } of living.values()) PlantView.awake.delete(view);
  living.clear();
  lives.clear();
  shapes.clear();
}

// ---- pictures
export const isReady = (c: PlantCase) => living.has(c.plant!.id);

let waiting: ReturnType<typeof setTimeout> | undefined;
export function prepare(cases: PlantCase[], first: number) {
  const next = () => [first, 0, 1, 2].map((i) => cases[i]).find((c) => c?.plant && living.get(c.plant.id)?.px !== (px || 1));
  if (waiting !== undefined || !next()) return;
  const work = () => {
    waiting = undefined;
    const c = next();
    if (!c) return;
    if (isBusy()) return void (waiting = setTimeout(work, 100));
    const plant = c.plant!;
    // Two steps, so the page can breathe in between
    if (!shapes.has(plant.id)) shapes.set(plant.id, prepared(plant, Kinds.sibling(plant.key, speciesOf(plant.key).planet.kind, plant.id)));
    else {
      const shape = shapes.get(plant.id)!;
      const old = living.get(plant.id);
      if (old) PlantView.awake.delete(old.view);
      const view = Kinds.draw(document.createElement('canvas'), shape, lifeOf(c, plant).plant, px || 1);
      view.clear = true; // the sky is behind it
      const picture = new Living(shape, view, px || 1);
      follow(c, picture, true);
      PlantView.paint(view);
      view.live = true;
      living.set(plant.id, picture);
    }
    waiting = setTimeout(work, 20);
  };
  waiting = setTimeout(work, 20);
}
/** Brings a picture to how its plant is now. False if nothing can be seen of the difference */
function follow(c: PlantCase, picture: Living, atOnce = false): boolean {
  const { plant: q } = lifeOf(c, c.plant!);
  const { view, shown } = picture;
  const wet = Math.round(c.water / 2.5) / 40;
  Signs.follow(view, q.signs, atOnce);
  if (!atOnce && Math.abs(shown.t - q.t) <= 0.002 && Math.abs(shown.f - q.f) <= 0.01 && Math.abs(shown.strength - q.life.s) <= 0.01 && shown.care === q.care.v && picture.wet === wet) return false;
  picture.shown = { t: q.t, f: q.f, strength: q.life.s, care: q.care.v };
  picture.wet = wet;
  picture.changes++;
  view.t = q.t;
  view.fruit = q.f;
  view.wet = c.water / 100;
  view.ps = pose(view.p, view.t, false);
  return true;
}
export function show(cases: PlantCase[]) {
  for (const c of cases) {
    const picture = c.plant && living.get(c.plant.id);
    if (!picture || !follow(c, picture)) continue;
    PlantView.paint(picture.view);
    PlantView.wake(picture.view);
  }
}
/** The same plant with twice as many dots, for looking closer. It stands still */
export function closer(c: PlantCase): View | undefined {
  const picture = c.plant && living.get(c.plant.id);
  if (!picture) return;
  const view = Kinds.draw(document.createElement('canvas'), picture.shape, lifeOf(c, c.plant!).plant, picture.px * 2);
  view.clear = true;
  view.signs.S.still = true;
  const { plant: q } = lifeOf(c, c.plant!);
  Signs.follow(view, q.signs, true);
  Object.assign(view, { t: q.t, fruit: q.f, wet: c.water / 100, ps: pose(view.p, q.t, false) });
  view.hang = PlantView.hangs(view);
  PlantView.paint(view);
  PlantView.awake.delete(view);
  return view;
}

// ---- touch: a finger or cursor passes through the plant
export function brush(view: View, point: { clientX: number; clientY: number }) {
  clearInterval(shiver);
  strokeAt(view, point);
}
let shiver: ReturnType<typeof setInterval> | undefined;
function strokeAt(view: View, { clientX, clientY }: { clientX: number; clientY: number }) {
  const box = view.canvas.getBoundingClientRect();
  const spot: [number, number] = [((clientX - box.left) * view.W) / box.width, ((clientY - box.top) * view.H) / box.height];
  if (PlantView.brush.C !== view) Object.assign(PlantView.brush, { C: view, path: [spot] });
  else PlantView.brush.path.push(spot);
  PlantView.wake(view);
}
/** What lies under the finger shivers: from now on it touches the plant. Ends when the finger moves on or is lifted */
export function nudge(view: View, { clientX, clientY }: { clientX: number; clientY: number }) {
  clearInterval(shiver);
  const far = view.canvas.getBoundingClientRect().height / 16;
  let step = 0;
  shiver = setInterval(() => {
    strokeAt(view, { clientX: clientX + far * Math.sin((step / 10) * 2 * Math.PI), clientY });
    if (++step > 10) clearInterval(shiver);
  }, 16);
}
export function letGo() {
  clearInterval(shiver);
  Object.assign(PlantView.brush, { C: null, path: [] });
}

// Signs of trouble that come or go move by themselves
PlantView.onframe = () => {
  for (const { view } of living.values()) if (view.canvas.isConnected && Signs.restless(view)) PlantView.wake(view);
};
