// The settings of a recipe: where they stand, what they are called, and where they work.
// The names here are the tool's. In the file and in the drawing code they keep their short keys (../../../prototype/planets/recipes.js).
import { LeafColor, PlantGen, Recipes, type Mode, type Rule } from 'virtual:engine';

type Rules = Record<string, Rule>;
export interface Setting {
  name: string;
  values: Record<string, string>;
}

// Better words than the keys of the drawing code. Values that aren't named here keep theirs
const NAMES: Record<string, { name?: string; values?: Record<string, string> }> = {
  stout: { name: 'Stem thickness' },
  arm: { name: 'Thorns and spines' },
  curve: { values: { lean: 'leaning', arching: 'bending over' } },
  amount: { values: { normal: 'as the climate decides' } },
  sway: { name: 'Leaves blown', values: { none: 'hardly' } },
  lflesh: { name: 'Flat or fleshy leaves' },
  str: { name: 'Leaf made of', values: { single: 'one blade', pair: 'a pair', trio: 'three', feather: 'a feather of leaflets', fan: 'a fan of leaflets', wheel: 'a wheel of leaflets', chain: 'a chain', fork: 'forking strips', feather2: 'a double feather', trio2: 'three times three' } },
  outline: { values: { fan: 'fan-shaped blade' } },
  tip: { values: { fork: 'split in two' } },
  flowers: { name: 'How many flowers', values: { some: 'some (about 4 to 12)', many: 'many (more than that)' } },
  flook: { values: { ring: 'floating ring', cupped: 'deep cup', snap: 'two lips', swept: 'swept back' } },
  cpair: { name: 'Two leaf colours', values: { drift: 'close to each other', same: 'the same, dark and light', ink: 'the dark one almost black', pale: 'the light one almost white', clash: 'opposites' } },
};
// Not offered: "no leaves" is one of "How many leaves", and any flowers at all is "must not be none"
const LEFT_OUT: Record<string, string[]> = { leaf: ['none'], flowers: ['yes'] };

export const SETTINGS: Record<string, Setting> = Object.fromEntries(
  Object.entries(Recipes.SETTINGS).map(([key, { name, values }]) => [
    key,
    { name: NAMES[key]?.name ?? name, values: Object.fromEntries(Object.entries(values).filter(([v]) => !LEFT_OUT[key]?.includes(v)).map(([v, text]) => [v, NAMES[key]?.values?.[v] ?? text.toLowerCase()])) },
  ]),
);
const LEAVES = ['amount', 'leaf', 'str', 'outline', 'tip', 'holes', 'edge', 'deco', 'lflesh', 'langle', 'habit', 'sway'];
const FLOWERS = ['flowers', 'fsize', 'flook'];
export const PARTS: Record<string, string[]> = {
  'Body and stems': ['body', 'size', 'stout', 'curve', 'taper', 'arm', 'depth', 'angle', 'place', 'span', 'mesh', 'cross'],
  Leaves: LEAVES,
  Roots: ['roots', 'rdeep', 'rwide', 'rdense', 'hanging'],
  Flowers: FLOWERS,
  Colours: ['chue', 'cstrength', 'cpair', 'shue', 'fhue', 'uhue'],
};
export const MODES: [Mode, string][] = [
  ['always', 'must be'],
  ['never', 'must not be'],
  ['mostly', 'is usually'],
  ['more', 'is more likely'],
  ['less', 'is less likely'],
];

// ---- where settings work. Measured 2026-12-29 by growing every body with every value: on these bodies nothing changes
const BODIES = Object.keys(SETTINGS.body.values);
const UNBRANCHED = ['palm-like', 'rosette', 'tuft', 'mat', 'fountain', 'tentacle', 'ladder', 'globe', 'leaf rosette', 'balloon stack', 'spring', 'bulb', 'corm', 'tuber', 'rhizome', 'lantern', 'periscope'];
const ONE_POINT = ['palm-like', 'rosette', 'tuft', 'leaf rosette', 'bulb', 'corm', 'tuber', 'rhizome', 'periscope'];
const FLESHY = ['leaf rosette', 'strings'];
const BULBS = ['bulb', 'corm', 'tuber', 'rhizome'];
const NOTHING: Record<string, string[]> = {
  depth: UNBRANCHED,
  angle: [...UNBRANCHED, 'column'],
  place: [...UNBRANCHED, 'column'],
  curve: ['tentacle', 'spring'],
  taper: ['globe'],
  arm: ['leaf rosette'],
  langle: ['periscope'],
  habit: ONE_POINT,
  lflesh: FLESHY,
  outline: FLESHY,
  tip: FLESHY,
  holes: FLESHY,
  edge: FLESHY,
  roots: [...BULBS, 'stilt', 'lantern'],
  hanging: ['globe', 'pads', 'balloon stack'],
  span: BODIES.filter((b) => b !== 'arch'),
  mesh: BODIES.filter((b) => b !== 'net'),
};
const WHY: Record<string, string> = {
  roots: 'they have roots of their own',
  habit: 'their leaves all grow from one point',
  lflesh: 'their leaves are always fleshy',
  outline: 'fleshy leaves have shapes of their own',
  tip: 'fleshy leaves have shapes of their own',
  holes: 'fleshy leaves have shapes of their own',
  edge: 'fleshy leaves have shapes of their own',
};
// Little would be left of these without leaves
const KEEP_LEAVES = ['rosette', 'tuft', 'leaf rosette', ...BULBS, 'periscope', 'lantern', 'palm-like'];
const OFTEN_BARE = ['column', 'candelabra', 'globe', 'pads', 'balloon stack', 'spring'];
const WHOLE = ['disc', 'fan', 'star'];
const SHAPES = ['outline', 'tip', 'holes', 'edge'];

const list = (names: string[]) => (names.length > 5 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', '));
/** What a setting can be for certain, whatever the climate wants. All of them if no rule says so */
function left(key: string, rules: Rules) {
  const all = Object.keys(Recipes.SETTINGS[key].values);
  const rule = rules[key];
  if (!rule?.values.length || !['always', 'never'].includes(rule.mode)) return all;
  return all.filter((v) => rule.values.includes(v) === (rule.mode === 'always'));
}
const traitsOf = (bodies: string[]) => new Set(['none', ...Object.values(PlantGen.CROSS).flat().filter(({ on }) => on.some((b) => bodies.includes(b))).map(({ trait }) => trait)]);

/** off: the setting can't do anything in this recipe, and why. note: what it can't do everywhere */
export function state(key: string, rules: Rules): { off?: string; note?: string } {
  const bodies = left('body', rules);
  const chosen = bodies.length < BODIES.length;
  if (key === 'body') return {};
  if (key === 'span' && !(chosen && bodies.includes('arch'))) return { off: 'only for the body arch' };
  if (key === 'mesh' && !(chosen && bodies.includes('net'))) return { off: 'only for the body net' };
  if (key === 'cross' && rules.cross && left('cross', rules).join() === 'none') return {}; // true anyway
  if (key === 'cross' && (!chosen || traitsOf(bodies).size === 1)) return { off: chosen ? 'this body has none to borrow' : 'choose a body first' };

  if (LEAVES.includes(key) && key !== 'amount' && left('amount', rules).join() === 'none' && !bodies.some((b) => KEEP_LEAVES.includes(b))) return { off: 'it has no leaves' };
  if (SHAPES.includes(key) && left('lflesh', rules).join() === 'fleshy') return { off: 'fleshy leaves have shapes of their own' };

  if ([...FLOWERS, 'fhue', 'uhue'].includes(key) && key !== 'flowers') {
    const some = left('flowers', rules);
    if (some.join() === 'none') return { off: 'it has no flowers' };
    const notes = [];
    if (some.includes('none')) notes.push('Some plants have no flowers. Fix how many to make sure they do.');
    if (key === 'uhue') notes.push('Not every plant with flowers has fruit.');
    if (key === 'fsize' && !rules.flowers) notes.push('Large ones are few, tiny ones many, unless you fix how many.');
    return notes.length ? { note: notes.join(' ') } : {};
  }
  if (key === 'cstrength' && left('chue', rules).join() === 'grey') return { off: 'grey has no strength' };

  const dead = bodies.filter((b) => NOTHING[key]?.includes(b));
  const why = WHY[key] ? `: ${WHY[key]}` : '';
  if (dead.length === bodies.length) return { off: `no effect on ${list(dead)}${why}` };
  const notes = [];
  if (dead.length) notes.push(chosen ? `No effect on ${list(dead)}${why}.` : `No effect on ${dead.length} of the ${BODIES.length} bodies${why}.`);
  if (key === 'amount' && rules.amount?.values.includes('none')) {
    const keep = bodies.filter((b) => KEEP_LEAVES.includes(b));
    if (keep.length && keep.length < bodies.length) notes.push(`Leaves always stay on ${chosen ? list(keep) : `${keep.length} bodies, such as rosette and tuft`}: little would be left without them.`);
  }
  if (['langle', 'habit', 'sway'].includes(key) && !rules.leaf && !rules.amount) {
    const bare = bodies.filter((b) => OFTEN_BARE.includes(b) && !dead.includes(b));
    if (chosen && bare.length) notes.push(`${list(bare)}: often without leaves. Fix a leaf size to make sure it has some.`);
  }
  if (key === 'leaf' && rules.leaf?.values.includes('none')) notes.push('"None" still works here, but now belongs to "How many leaves".');
  const lost = rules[key]?.values.filter((v) => blocked(key, v, rules));
  if (lost?.length) notes.push(`Can't be here: ${lost.map((v) => `${SETTINGS[key].values[v] ?? v} (${blocked(key, v, rules)})`).join(', ')}.`);
  return notes.length ? { note: notes.join(' ') } : {};
}
/** A colour to show beside a value's name, or nothing */
export function swatch(key: string, value: string): string {
  if (!['chue', 'shue', 'fhue', 'uhue'].includes(key)) return '';
  if (value === 'white') return '#fff';
  if (value === 'grey') return '#999';
  const family = LeafColor.FAMILIES[value];
  if (!family) return '';
  const light = value === 'yellow' || value === 'lime' ? 0.85 : 0.65;
  return LeafColor.hex(light, LeafColor.most(light, family.at) * 0.9, family.at);
}
/** Why a value can't come true in this recipe, or nothing */
export function blocked(key: string, value: string, rules: Rules): string {
  const bodies = left('body', rules);
  if (key === 'amount' && value === 'none' && bodies.every((b) => KEEP_LEAVES.includes(b))) return 'little would be left of this body';
  if (key === 'cross' && !traitsOf(bodies).has(value)) return 'not for this body';
  if (key === 'outline' && WHOLE.includes(value) && !left('str', rules).includes('single')) return 'only for leaves made of one blade';
  if (key === 'str' && value !== 'single' && left('outline', rules).every((v) => WHOLE.includes(v))) return 'disc, fan and star are one blade';
  return '';
}
