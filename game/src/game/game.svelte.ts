// Everything the player has, and everything they can do. The pages only read `game` and call the functions here.
// How plants grow is in life.svelte.ts. What all players share comes from World, where a server will stand one day.
import { names, numbers } from 'virtual:content';
import { World, type Mark, type PackedLife, type Values } from 'virtual:engine';
import { SETTINGS, type Setting, type Settings } from './settings.ts';
import { arrive, openStars, savedStars, speciesOf, starOf, type SavedStars } from './planets.ts';
import { examples } from './example.ts';
import * as life from './life.svelte.ts';
import { SLOW } from './mode.ts';
import { say } from '../texts.ts';

export const HOUR = 36e5;
export const DAY = 24 * HOUR;
const FIRST = 3; // a new game starts at this star, so there is something to find already
export const MOST_SEEDS = numbers.seeds.held;

export interface Seed {
  id: number;
  key: string;
  /** Taken as an undiscovered one */
  unknown: boolean;
}
/** One edit of a setting: when, and what is written about it */
interface Edit {
  at: number;
  text: string;
  from: string;
}
export interface Day {
  before: Settings;
  after: Settings;
  /** How well it went, 0 to 1, and over how many milliseconds that was measured */
  care: number;
  measured: number;
  edits: Partial<Record<Setting, Edit[]>>;
  mark?: Mark;
}
export interface Plant {
  /** Its own number: makes it a sibling of its species, unlike any other */
  id: number;
  key: string;
  unknown: boolean;
  planted: number;
  /** Until when it has lived */
  last: number;
  hours: number;
  days: Day[];
  /** Looked after perfectly from the start: the examples of a new game */
  example?: boolean;
  result?: { letter: string; quality: number };
  /** Not in the garden, as its owner wished */
  out?: boolean;
  /** Planted before anybody had discovered it */
  first?: boolean;
  life?: PackedLife;
  air?: Values;
}
export interface PlantCase {
  stage: 'empty' | 'ready' | 'growing' | 'grown' | 'dead';
  settings: Settings;
  /** The seed lying ready */
  seed?: number;
  plant?: Plant;
  /** The player shows or hides what is known about its planet. Not chosen: see showsFacts */
  facts?: boolean;
}
interface Game {
  /** How far the clock was put forward, for testing */
  skipped: number;
  /** Days of stay and vote, hours of travel, and per and most, as in numbers.ts: kept, so changing them never changes the past. Missing in older games: 14, 4, 1, 1 and 750 */
  world: { seed: number; size: number; t0: number; stay?: number; travel?: number; vote?: number; per?: number; most?: number };
  next: number;
  seeds: Seed[];
  cases: PlantCase[];
  /** The case in front */
  at: number;
  /** Plants that left their case, newest first. how: grown, dead, or removed by the player */
  past: (Plant & { how: 'grown' | 'dead' | 'removed' })[];
  /** Where the ship was when the player last looked (journey.ts) */
  seen: string;
}

const SAVE = SLOW ? 'cosmic-garden-slow' : 'cosmic-garden-2'; // 1: when water was poured by hand
export const game: Game = $state({ skipped: 0, world: { seed: 0, size: 0, t0: 0 }, next: 1, seeds: [], cases: [], at: 0, past: [], seen: '' });
/** What the player did in the shared world. World adds to this list itself, so it stays a plain one */
let log: unknown[] = [];
/** The time as the pages see it. It moves on twice a second */
export const clock = $state({ now: 0 });
export const now = () => Date.now() + game.skipped;

const emptyCase = (): PlantCase => ({ stage: 'empty', settings: { temperature: 20, light: 50, water: 50, humidity: 50, soil: 2 } });
export const newDay = (c: PlantCase): Day => ({ before: { ...c.settings }, after: { ...c.settings }, care: 1, measured: 0, edits: {} });

// ---- what is known about a plant or a seed. Read again as time passes, because others discover and name plants too
/** Taken as an unknown one, and nobody has discovered it since */
export const isSecret = (x: { key: string; unknown: boolean }) => (void clock.now, x.unknown && !World.since(x.key));
export const nameOf = (x: { key: string; unknown: boolean }) => (void clock.now, isSecret(x) || (x.unknown && !World.name(x.key)) ? say('people.unknown') : World.name(x.key) || say('people.unnamed'));
export const isHere = (key: string) => speciesOf(key).n === World.starAt(clock.now);
/** The day it is in, from 1. After its end: how many days it lived */
export const dayOf = (plant: Plant) => Math.max(1, Math.ceil(plant.hours / 24 - 1e-6));

export const isHollow = (c: PlantCase) => c.stage === 'empty' || c.stage === 'ready';
export const isOver = (c: PlantCase) => c.stage === 'grown' || c.stage === 'dead';
/** What is known about the planet is needed to choose the settings: it shows until the plant's first day is over, or as the player wants */
export const showsFacts = (c: PlantCase) => c.facts ?? (c.stage === 'ready' || (c.stage === 'growing' && dayOf(c.plant!) < 2));
export const seedIn = (c: PlantCase) => game.seeds.find((seed) => seed.id === c.seed);

// ---- seeds
const held = () => [...game.seeds.map((s) => s.key), ...game.cases.flatMap((c) => c.plant?.key ?? [])];
function addSeed(key: string, unknown: boolean) {
  game.seeds.push({ id: game.next++, key, unknown });
  World.act(now(), 'take', key);
}
/** Takes an undiscovered seed from a planet of this star, or from any of them */
export function takeSeed(planet?: number): boolean {
  const star = World.starAt(now());
  if (game.seeds.length >= MOST_SEEDS || now() >= World.leaveAt(star)) return false;
  const keys = (planet === undefined ? World.planets(star) : [planet]).flatMap((p) => World.unknown(star, p, held()) ?? []);
  if (!keys.length) return false;
  addSeed(keys[Math.floor(Math.random() * keys.length)], true);
  save();
  return true;
}
/** Takes a seed of a plant that is known already */
export function takeKnown(key: string): boolean {
  if (game.seeds.length >= MOST_SEEDS || !World.canTake(key)) return false;
  addSeed(key, false);
  save();
  return true;
}
/** Can seeds of this known plant still be taken? */
export const isOffered = (key: string) => (void clock.now, World.canTake(key));
/** Is there one the player doesn't have yet? */
export const canTake = (planet: number) => (void clock.now, !!World.unknown(World.starAt(clock.now), planet, held()));
function takeOut(seed: Seed) {
  for (const c of game.cases) if (c.seed === seed.id) Object.assign(c, { stage: 'empty', seed: undefined });
}
export function throwAway(seed: Seed) {
  takeOut(seed);
  game.seeds = game.seeds.filter((s) => s.id !== seed.id);
  World.act(now(), 'drop', seed.key);
  save();
}
/** Lays a seed into a case, where it waits until its settings are chosen. The case in front if it is free, else the first free one */
export function lay(seed: Seed): boolean {
  const free = [game.at, 0, 1, 2].find((i) => isHollow(game.cases[i]) && (i === game.at || game.cases[i].stage === 'empty'));
  if (free === undefined) return false;
  takeOut(seed);
  Object.assign(game.cases[free], { stage: 'ready', seed: seed.id, facts: undefined });
  game.at = free;
  save();
  return true;
}

// ---- growing
export function plant(c: PlantCase) {
  const seed = seedIn(c);
  if (c.stage !== 'ready' || !seed) return;
  const t = now();
  c.plant = { id: game.next++, key: seed.key, unknown: seed.unknown, planted: t, last: t, hours: 0, days: [newDay(c)] };
  c.seed = undefined;
  c.stage = 'growing';
  game.seeds = game.seeds.filter((s) => s.id !== seed.id);
  sync();
  save();
}
/** The plant leaves its case: complete, dead, or removed. Returns its number */
export function clear(c: PlantCase): number | undefined {
  if (!c.plant) return;
  const { id } = c.plant;
  const how = c.stage === 'growing' ? 'removed' : (c.stage as 'grown' | 'dead');
  life.keep(c);
  game.past.unshift({ ...$state.snapshot(c.plant), how });
  life.forget(c.plant);
  Object.assign(c, emptyCase(), { plant: undefined, seed: undefined, facts: undefined });
  save();
  return id;
}
/** A completed plant stands in the garden, unless its owner only keeps it in the diary. Chosen once, when it is completed */
export function keepOut(id: number, out: boolean) {
  const plant = game.past.find((x) => x.id === id);
  if (plant) plant.out = out || undefined;
  save();
}

// ---- settings
/** Writes an edit into the diary of the day. Edits of one setting within five minutes count as one */
function note(c: PlantCase, what: Setting, text: string, from: string) {
  const day = c.plant?.days.at(-1);
  if (!day || c.stage !== 'growing') return;
  day.edits[what] ??= [];
  const edits = day.edits[what]; // read again: only what comes out of the game's data is watched and saved
  const last = edits.at(-1);
  const at = now();
  if (last && at - last.at < 5 * 6e4) {
    last.at = at;
    last.text = text;
    if (last.from === text) edits.pop();
  } else edits.push({ at, text, from });
  if (!edits.length) delete day.edits[what];
}
/** While the finger is on the slider the value only shows. This makes it count */
export function settle(c: PlantCase, setting: Setting, from: number) {
  const { show } = SETTINGS[setting];
  if (from === c.settings[setting]) return;
  note(c, setting, show(c.settings[setting]), show(from));
  sync();
  save();
}

// ---- time
/** Brings everything to this moment. A plant whose picture isn't ready waits, and everybody waits with it, so all happens in the right order */
export function sync() {
  const growing = game.cases.filter((c) => c.stage === 'growing');
  life.prepare(game.cases, game.at);
  const t = Math.min(now(), ...growing.filter((c) => !life.isReady(c)).map((c) => c.plant!.last));
  const grown: PlantCase[] = [];
  let changed = false;
  for (const c of growing) {
    if (!life.isReady(c) || t - c.plant!.last <= 1500) continue;
    const days = c.plant!.days.length;
    const end = life.pass(c, t);
    if (end) c.stage = end;
    if (end === 'grown') grown.push(c);
    changed ||= !!end || c.plant!.days.length !== days;
  }
  // The others learn of each plant at the moment it was fully grown, also when that was while the page was closed
  for (const { plant: p } of grown.sort((a, b) => a.plant!.last - b.plant!.last)) {
    p!.result = life.result(p!);
    p!.first = World.act(p!.last, 'grew', p!.key, p!.planted, p!.result.quality);
  }
  World.to(t);
  clock.now = now();
  if (arrive(World.starAt(clock.now))) changed = true;
  life.show(game.cases);
  if (changed) save();
}
export function skip(hours: number) {
  if (SLOW) return;
  game.skipped += hours * HOUR;
  sync();
  save();
}

// ---- a new game, saving
const openWorld = (done: unknown[]) => {
  log = World.open({ ...$state.snapshot(game.world), hard: (n, p) => starOf(n).planets[p].hard, words: names, planets: (n) => starOf(n).planets.length }, done);
};
/** others: for testing, with stars that no other game has. Otherwise the same start as in the wireframe: a growing plant, a fully grown one, an empty case, two seeds, and some plants in the diary */
export function startAgain({ size = 50, others = false } = {}) {
  life.forgetAll();
  openStars({ old: 0, made: {}, ...(others && { seed: Math.floor(Math.random() * 1e6) }) });
  const t = Date.now();
  const { ship, plants } = numbers;
  const stay = ship.stay * DAY;
  if (SLOW) return startSlow(t, size);
  const leaves = t + Math.min(6 * DAY + 4 * HOUR, stay * 0.45);
  Object.assign(game, { skipped: 0, world: { seed: Math.floor(Math.random() * 1e6), size, t0: leaves - stay - (FIRST - 1) * (stay + ship.travel * HOUR), ...ship, per: plants.perPlayer, most: plants.most }, next: 1, seeds: [], at: 0, past: [], seen: `${FIRST}`, cases: [emptyCase(), emptyCase(), emptyCase()] });
  openWorld([]);
  World.to(t);
  const left = World.planets(FIRST).flatMap((p) => World.undiscovered(FIRST, p));
  const take = (fits: (key: string) => boolean) => (left.some(fits) ? left.splice(left.findIndex(fits), 1)[0] : undefined);
  const grow = (i: number, key: string | undefined, days: number) => {
    if (!key) return;
    const c = game.cases[i];
    const planted = t - days * DAY;
    c.stage = 'growing';
    c.plant = { id: game.next++, key, unknown: true, planted, last: planted, hours: 0, days: [newDay(c)], example: true };
    World.act(t, 'take', key);
  };
  const ripe = take((key) => World.days(key) < 8);
  grow(0, take((key) => World.days(key) > 5) ?? take(() => true), 2.6);
  grow(1, ripe, ripe ? World.days(ripe) + 0.5 : 0);
  const other = take(() => true);
  if (other) addSeed(other, true);
  const known = World.planets(FIRST).flatMap((p) => World.known(FIRST, p))[0];
  if (known) addSeed(known, false);
  game.past = examples((star) => World.planets(star).flatMap((p) => World.known(star, p)), t, () => game.next++);
  sync();
  save();
}

/** The slow test: the ship arrives right now at a star with three planets, and everybody begins there. Nothing grows yet */
function startSlow(t: number, size: number) {
  const { ship, plants } = numbers;
  let star = FIRST;
  while (starOf(star).planets.length !== 3) star++;
  const world = { seed: Math.floor(Math.random() * 1e6), size, t0: t - (star - 1) * (ship.stay * DAY + ship.travel * HOUR), ...ship, per: plants.perPlayer, most: plants.most };
  Object.assign(game, { skipped: 0, world, next: 1, seeds: [], at: 0, past: [], seen: '', cases: [emptyCase(), emptyCase(), emptyCase()] });
  openWorld([]);
  World.to(t);
  sync();
  save();
}

export function save() {
  for (const c of game.cases) if (c.plant) life.keep(c);
  try {
    localStorage.setItem(SAVE, JSON.stringify({ ...game, log, stars: savedStars() }));
  } catch {
    // Full or forbidden: the game goes on, it only isn't remembered
  }
}
/** Starts the game and its clock. Returns how to stop it */
export function start(): () => void {
  let saved: (Game & { log?: unknown[]; stars?: SavedStars }) | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(SAVE) ?? 'null');
  } catch {
    // Not readable: a new game
  }
  if (saved?.cases?.length) {
    const { log: done = [], stars, ...rest } = saved;
    Object.assign(game, { seen: '' }, rest);
    // Saved before planets were made by rule: the stars until now stay as they were
    openStars(stars ?? { old: Math.floor((now() - game.world.t0) / ((game.world.stay ?? 14) * DAY + (game.world.travel ?? 1) * HOUR)) + 1, made: {} });
    openWorld(done);
    sync();
  } else startAgain();
  const beat = setInterval(sync, 500);
  const saving = setInterval(save, 1e4);
  const leave = () => document.visibilityState === 'hidden' && save();
  document.addEventListener('visibilitychange', leave);
  addEventListener('pagehide', save);
  return () => {
    clearInterval(beat);
    clearInterval(saving);
    document.removeEventListener('visibilitychange', leave);
    removeEventListener('pagehide', save);
    save();
  };
}
