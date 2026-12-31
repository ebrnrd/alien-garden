// The settings of a recipe: where they stand, what they are called, and where they work.
// The names here are the tool's. In the file and in the drawing code they keep their short keys (../../../prototype/planets/recipes.js).
import { LeafColor, PlantGen, Recipes, type Mode, type Rule } from 'virtual:engine';

type Rules = Record<string, Rule>;
export interface Setting {
  name: string;
  values: Record<string, string>;
}

const BY_RULE = { any: 'any of these rules', same: 'same colour', near: 'close to it', neighbour: 'next to it', square: 'a quarter turn away', triad: 'a third of a turn away (triad)', split: 'almost opposite (split)', complement: 'opposite (complementary)' };
// Better words than the keys of the drawing code. Values that aren't named here keep theirs
const NAMES: Record<string, { name?: string; values?: Record<string, string> }> = {
  stout: { name: 'Stem thickness' },
  arm: { name: 'Thorns and spines' },
  coat: { name: 'Coat on the stems' },
  coatmuch: { name: 'How thick the coat is' },
  curve: { values: { lean: 'leaning', arching: 'bending over' } },
  amount: { values: { one: 'only one', normal: 'as the climate decides' } },
  sway: { name: 'Leaves blown', values: { none: 'hardly' } },
  lflesh: { name: 'Flat or fleshy leaves' },
  stalk: { values: { none: 'none, right on the stem' } },
  str: { name: 'Leaf structure', values: { single: 'one blade', pair: 'a pair', trio: 'three', feather: 'a feather of leaflets', fan: 'a fan of leaflets', wheel: 'a wheel of leaflets', chain: 'a chain', fork: 'forking strips', feather2: 'a double feather', trio2: 'three times three' } },
  outline: { name: 'Leaf shape', values: { fan: 'fan-shaped blade' } },
  tip: { values: { fork: 'split in two' } },
  deco: { name: 'Plain or patterned leaves' },
  floats: { values: { round: 'round', cap: 'mushroom', beads: 'string of beads', twin: 'two together', trio: 'three together' } },
  flowers: { name: 'How many flowers', values: { some: 'some (about 4 to 12)', many: 'many (more than that)' } },
  fruits: { name: 'How many fruits', values: { some: 'some (about 4 to 12)', many: 'as many as fit' } },
  usize: { values: { middle: 'medium', big: 'large' } },
  ulook: { values: { flat: 'squat', hand: 'fingers', head: 'seed head' } },
  flook: { values: { ring: 'floating ring', cupped: 'deep cup', snap: 'two lips', swept: 'swept back' } },
  lrule: { name: 'Leaf colour, from the planet', values: BY_RULE },
  frule: { name: 'Flower colour, from the leaves', values: BY_RULE },
  urule: { name: 'Fruit colour, from the leaves', values: BY_RULE },
  cpair: { name: 'Two leaf colours', values: { drift: 'close to each other', same: 'the same, dark and light', ink: 'the dark one almost black', pale: 'the light one almost white', clash: 'opposites' } },
};
// Not offered: "no leaves" is one of "How many leaves", no pattern is one of "Plain or patterned leaves", and any flowers at all is "must not be none"
const LEFT_OUT: Record<string, string[]> = { leaf: ['none'], pattern: ['none'], flowers: ['yes'], fruits: ['yes'] };

export const SETTINGS: Record<string, Setting> = Object.fromEntries(
  Object.entries(Recipes.SETTINGS).map(([key, { name, values }]) => [
    key,
    { name: NAMES[key]?.name ?? name, values: Object.fromEntries(Object.entries(values).filter(([v]) => !LEFT_OUT[key]?.includes(v)).map(([v, text]) => [v, NAMES[key]?.values?.[v] ?? text.toLowerCase()])) },
  ]),
);
const LEAVES = ['amount', 'leaf', 'floats', 'floatskin', 'str', 'outline', 'tip', 'holes', 'edge', 'deco', 'pattern', 'bend', 'lflesh', 'fat', 'stalk', 'langle', 'habit', 'sway'];
const FLOWERS = ['flowers', 'fsize', 'flook', 'fspot', 'glow'];
const FRUIT = ['fruits', 'usize', 'ulook', 'uskin', 'uopen'];
export const PARTS: Record<string, string[]> = {
  'Body and stems': ['body', 'size', 'stout', 'curve', 'shut', 'turned', 'turnwhat', 'taper', 'surface', 'sedge', 'arm', 'depth', 'angle', 'place', 'span', 'mesh', 'cross', 'rhythm'],
  Coat: ['coat', 'coatmuch', 'coatcolour'],
  Leaves: LEAVES,
  Roots: ['roots', 'rdeep', 'rwide', 'rdense', 'hanging'],
  Flowers: FLOWERS,
  Fruit: FRUIT,
  Colours: ['lrule', 'chue', 'cstrength', 'cpair', 'shue', 'frule', 'fhue', 'urule', 'uhue'],
};
/** The bodies by type, under the names the tool gives the types */
const TYPE_NAMES: Record<string, string> = { woody: 'Woody plants', herb: 'Soft plants', climber: 'Climbers', succulent: 'Succulents', geophyte: 'Bulbs and tubers' };
export const BODY_GROUPS: [string, string[]][] = PlantGen.TYPES.map((type) => [TYPE_NAMES[type], Object.keys(PlantGen.SF[type].base)]);
/** What each body looks like, as it is drawn now */
export const BODY_TIPS: Record<string, string> = {
  tree: 'A trunk with a branching crown, sometimes two or three trunks.',
  shrub: 'Many woody stems from the ground, each with branches.',
  'palm-like': 'A stout trunk with all its large leaves at the top. It rarely forks.',
  creeping: 'Thin woody stems run along the ground to both sides and send up short shoots.',
  arch: 'Stems arc over, root where they touch the soil and arc again: a chain of loops.',
  stilt: 'A trunk with a crown, lifted above the soil on a cage of roots.',
  'woody spring': 'A woody stem coiled into loops like a spring, mostly standing.',
  rosette: 'A ring of leaves on the ground, without a visible stem. Flowers stand on bare stalks.',
  upright: 'A few soft stems that grow straight up, with few or no branches.',
  tuft: 'A dense bunch of long, narrow leaves from one point, like grass.',
  cushion: 'Many short, thick stems packed with tiny leaves: a low clump.',
  mat: 'Runners lie flat on the soil and send up short leafy shoots.',
  fountain: 'One short stem breaks into many thin threads that fall back down on all sides.',
  tentacle: 'A few thick, soft stems with curling tips. Leaves only at the foot.',
  'soft spring': 'A soft stem coiled into loops like a spring, mostly standing.',
  twiner: 'Long thin stems wander up the back wall. All climbers but net and ladder share these stems; here some leaves end in a long tip.',
  tendril: 'The same stems as the twiner. Its leaves come more often in pairs or as feathers.',
  scrambler: 'The same stems as the twiner, but usually with prickles, thorns or hooks.',
  'root climber': 'The same stems as the twiner. Its leaves are more often round, cut or full of holes.',
  trailing: 'The same stems as the twiner, but its branches droop. Its leaves are more often round or in chains.',
  net: 'Climbing stems cross and grow together where they touch, like a net on the back wall.',
  ladder: 'Two climbing stems side by side, joined by rungs.',
  column: 'One thick, fleshy stem without branches, usually with spines and no leaves.',
  candelabra: 'A thick, fleshy stem with arms that curve up, usually with spines and no leaves.',
  globe: 'One round, fleshy ball on the ground, usually with spines and no leaves.',
  pads: 'Flat, fleshy pieces that grow out of each other, like a prickly pear.',
  'leaf rosette': 'A ring of thick, fleshy leaves on the ground, almost without a stem.',
  strings: 'Thin stems run along the ground with small, fleshy leaves, often round like beads.',
  caudex: 'A swollen base with thin, leafy stems on top.',
  'balloon stack': 'Round, inflated bodies stacked on each other, each smaller than the one below.',
  spring: 'A fleshy stem coiled into loops like a spring, mostly lying on the soil.',
  bulb: 'Long narrow leaves and bare flower stalks from the ground, with a bulb in the soil.',
  corm: 'Narrow leaves and bare flower stalks from the ground, with a stack of flat, ringed bodies in the soil.',
  tuber: 'Broad leaves and bare flower stalks from the ground, with swollen lumps in the soil.',
  rhizome: 'Long leaves and bare flower stalks from the ground, with a thick, jointed stem lying in the soil.',
  lantern: 'The swollen root sits above the soil, on roots that reach down. Leaves and a flower stalk grow on top.',
  periscope: 'A tall bare stalk with one huge leaf at the top, rarely two or three.',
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
  coat: ['leaf rosette'],
  shut: ['stilt', 'ladder', 'globe', 'pads', 'balloon stack', 'leaf rosette'], // measured 2026-12-30
  turnwhat: ['palm-like', 'rosette', 'tuft', 'tentacle', 'globe', 'leaf rosette', 'balloon stack', 'pads', 'column', 'spring', 'woody spring', 'soft spring', 'stilt', ...BULBS, 'lantern', 'periscope'], // the same
  surface: ['rosette', 'tuft', 'ladder', 'leaf rosette', 'bulb', 'corm', 'rhizome', 'periscope'], // the same
  langle: ['periscope'],
  habit: ONE_POINT,
  lflesh: FLESHY,
  bend: FLESHY,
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
  coat: 'they have almost no stem',
  surface: 'their stems are too thin or too short to show it',
  shut: 'their stems are too stiff, too short or held in place',
  turnwhat: 'they have no branches that can turn, so only their leaves do',
  roots: 'they have roots of their own',
  habit: 'their leaves all grow from one point',
  lflesh: 'their leaves are always fleshy',
  bend: 'their leaves are always fleshy',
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
// What floats don't have: they are smooth, see-through and always upright
const NOT_ON_FLOATS = [...SHAPES, 'str', 'deco', 'pattern', 'bend', 'lflesh', 'fat', 'stalk', 'sway'];
// Fruit forms whose skin is always smooth, and those that can't open
const SMOOTH = ['lumpy', 'cluster', 'winged', 'cage'];
const CLOSED = [...SMOOTH, 'horn', 'pod', 'beads', 'coil', 'hand', 'head', 'ring', 'stack'];
// Bodies without such a place for flowers, measured 2026-12-30
const NO_SPOT: Record<string, string[]> = {
  tip: ['lantern'],
  armpit: ['globe', 'pads', 'balloon stack'],
  stalk: BODIES.filter((b) => !['rosette', 'tuft', 'fountain', ...BULBS, 'lantern'].includes(b)),
  wood: ['rosette', 'tuft', 'mat', 'fountain', 'tentacle', 'soft spring', 'trailing', 'net', 'ladder', 'globe', 'pads', 'strings', 'balloon stack', ...BULBS, 'lantern', 'periscope'],
};

// The most flowers a plant can have, and the fewest it needs for so much fruit: steps of the same scale
const STEPS = ['none', 'one', 'few', 'some', 'many'];
const mostFlowers = (rules: Rules) => Math.max(...left('flowers', rules).map((v) => (v === 'yes' ? STEPS.length : STEPS.indexOf(v))));
/** Settings that only show once the plant bears fruit, or only while it is in flower */
export const stageOf = (key: string) => ([...FRUIT, 'urule', 'uhue'].includes(key) ? 'fruit' : [...FLOWERS, 'frule', 'fhue'].includes(key) ? 'flower' : undefined);

const list = (names: string[]) => (names.length > 5 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', '));
/** What a setting can be for certain, whatever the climate wants. All of them if no rule says so */
function left(key: string, rules: Rules) {
  const all = Object.keys(Recipes.SETTINGS[key].values);
  const rule = rules[key];
  if (!rule?.values.length || !['always', 'never'].includes(rule.mode)) return all;
  return all.filter((v) => rule.values.includes(v) === (rule.mode === 'always'));
}
const traitsOf = (bodies: string[]) => new Set(['none', ...Object.values(PlantGen.CROSS).flat().filter(({ on }) => on.some((b) => bodies.includes(b))).map(({ trait }) => trait)]);

/** With one rule per setting: what is certain, if anything is */
const joined = (rules: Rules): Rules => Object.fromEntries(Object.entries(rules).map(([key, rule]) => [key, rule.also && key in SETTINGS ? (Recipes.join(key, rule) ?? Recipes.all(rule)[0] ?? rule) : rule]));
/** What is wrong with one of several rules for a setting, or nothing. at: which one */
export function quarrel(key: string, rule: Rule, at: number): string {
  const all = [rule, ...(rule.also ?? [])];
  const mine = all[at];
  const others = all.filter((r, i) => i !== at && r.values.length && ['always', 'never'].includes(r.mode));
  if (!mine.values.length || !others.length) return '';
  const rest = left(key, { [key]: Recipes.join(key, { ...others[0], also: others.slice(1) })! });
  const against = mine.mode === 'never' || mine.mode === 'less';
  const now = rest.filter((v) => mine.values.includes(v) !== against);
  if (!now.length) return ['always', 'never'].includes(mine.mode) ? 'Contradicts another rule here. The lower one is ignored.' : 'Contradicts a stricter rule here, so it is ignored.';
  return now.length === rest.length ? 'Changes nothing: another rule here already settles it.' : '';
}

/** off: the setting can't do anything in this recipe, and why. note: what it can't do everywhere */
export function state(key: string, all: Rules): { off?: string; note?: string } {
  const rules = joined(all);
  const bodies = left('body', rules);
  const chosen = bodies.length < BODIES.length;
  if (key === 'body') return {};
  if (key === 'span' && !(chosen && bodies.includes('arch'))) return { off: 'only for the body arch' };
  if (key === 'mesh' && !(chosen && bodies.includes('net'))) return { off: 'only for the body net' };
  if (key === 'cross' && rules.cross && left('cross', rules).join() === 'none') return {}; // true anyway
  if (key === 'cross' && (!chosen || traitsOf(bodies).size === 1)) return { off: chosen ? 'this body has none to borrow' : 'choose a body first' };

  // without a rule only a few plants have a coat, turn, shut or have floats, so what goes with them has nothing to work on
  if (key.startsWith('coat') && key !== 'coat' && left('coat', rules).join() === 'none') return { off: 'it has no coat' };
  if (key.startsWith('coat') && key !== 'coat' && !rules.coat?.values.length) return { off: 'choose a coat first' };

  // the same with turning. Stems held in stay so, and leaves that are turned can't be blown as well
  if (key === 'turnwhat' && left('turned', rules).join() === 'none') return { off: "it isn't turned" };
  if (key === 'turnwhat' && !rules.turned?.values.length) return { off: 'choose which way it turns first' };
  if (key === 'turnwhat' && !left('shut', rules).includes('none') && rules.shut?.values.length) return { off: 'its stems are held in, so only its leaves turn' };
  if (key === 'sway' && rules.turned?.values.length && !left('turned', rules).includes('none')) return { off: `"${SETTINGS.turned.name}" already decides it` };

  if (LEAVES.includes(key) && key !== 'amount' && left('amount', rules).join() === 'none' && !bodies.some((b) => KEEP_LEAVES.includes(b))) return { off: 'it has no leaves' };
  const floats = !!rules.floats?.values.length && !left('floats', rules).includes('none');
  if (key === 'floatskin' && left('floats', rules).join() === 'none') return { off: 'it has no floats' };
  if (key === 'floatskin' && !rules.floats?.values.length) return { off: 'choose floats first' };
  if (floats && NOT_ON_FLOATS.includes(key)) return { off: 'it has floats instead of leaves' };
  if (floats && key === 'turnwhat' && left(key, rules).join() === 'leaves') return { note: 'Floats always stand upright, so little will turn.' };
  // patterns and bends: decided by a rule about plain leaves, or about fleshy ones
  if (key === 'pattern' && left('deco', rules).join() === 'none') return { off: 'its leaves are plain' };
  if (key === 'deco' && rules.pattern?.values.length && !left('pattern', rules).includes('none')) return { off: `"${SETTINGS.pattern.name}" already decides it` };
  if (key === 'bend' && left('lflesh', rules).join() === 'fleshy') return { off: 'only for flat leaves' };
  if (key === 'fat') {
    if (left('lflesh', rules).join() === 'flat') return { off: 'its leaves are flat' };
    const flat = SHAPES.find((k) => rules[k]?.mode === 'always' && rules[k].values.some((v) => !['plain', 'none', 'smooth'].includes(v)));
    if (flat && !rules.lflesh) return { off: `"${SETTINGS[flat].name}" makes its leaves flat` };
    if (rules.fat?.values.length && rules.fat.mode !== 'always' && !rules.lflesh) return { note: 'Only on plants with fleshy leaves.' };
  }
  if (key === 'rhythm') return { note: 'Only shows while the plant grows, so not in the pictures here.' };
  if (key === 'uskin' && left('ulook', rules).every((v) => SMOOTH.includes(v))) return { off: 'this fruit shape is always smooth' };
  if (key === 'uopen' && left('ulook', rules).every((v) => CLOSED.includes(v))) return { off: "this fruit shape can't open" };
  if (SHAPES.includes(key) && left('lflesh', rules).join() === 'fleshy') return { off: 'fleshy leaves have shapes of their own' };

  const fixed = { lrule: 'chue', frule: 'fhue', urule: 'uhue' }[key];
  if (fixed && rules[fixed]?.values.length && rules[fixed].mode === 'always') return { off: `"${SETTINGS[fixed].name}" already decides it` };
  if (stageOf(key) === 'fruit') {
    if (left('fruits', rules).join() === 'none' && key !== 'fruits') return { off: 'it has no fruit' };
    if (mostFlowers(rules) === 0 && left('fruits', rules).join() !== 'none') return { off: 'it has no flowers, and fruit grows from them' };
    const lost = key === 'fruits' ? rules.fruits?.values.filter((v) => blocked(key, v, rules)) : [];
    if (lost?.length && rules.fruits.mode !== 'never') return { note: `Can't be here: ${lost.map((v) => `${SETTINGS.fruits.values[v]} (${blocked(key, v, rules)})`).join(', ')}.` };
    return key !== 'fruits' && left('fruits', rules).includes('none') ? { note: 'Some plants have no fruit. Fix how many to make sure they do.' } : {};
  }
  if ([...FLOWERS, 'frule', 'fhue'].includes(key) && key !== 'flowers') {
    const some = left('flowers', rules);
    if (some.join() === 'none') return { off: 'it has no flowers' };
    const notes = [];
    if (some.includes('none')) notes.push('Some plants have no flowers. Fix how many to make sure they do.');
    const lost = rules[key]?.mode === 'never' ? [] : (rules[key]?.values.filter((v) => blocked(key, v, rules)) ?? []);
    if (lost.length) notes.push(`Can't be here: ${lost.map((v) => `${SETTINGS[key].values[v]} (${blocked(key, v, rules)})`).join(', ')}.`);
    if (key === 'glow' && rules.glow?.values.length && rules.glow.values.some((v) => v !== 'none')) notes.push('The smaller a flower, the weaker its light. It shows most in a dark case, so the pictures here are dark.');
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
  if (key === 'amount' && rules.amount?.mode !== 'never' && rules.amount?.values.includes('one') && left('str', rules).some((v) => v !== 'single')) {
    notes.push('A leaf in several parts can look like several leaves. Set "Leaf structure" to one blade to avoid it.');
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
export function blocked(key: string, value: string, all: Rules): string {
  const rules = joined(all);
  const bodies = left('body', rules);
  if (key === 'amount' && value === 'none' && bodies.every((b) => KEEP_LEAVES.includes(b))) return 'little would be left of this body';
  if (key === 'fruits' && STEPS.indexOf(value) > mostFlowers(rules)) return 'more than there are flowers';
  if (key === 'cross' && !traitsOf(bodies).has(value)) return 'not for this body';
  if (key === 'fspot' && bodies.every((b) => NO_SPOT[value]?.includes(b))) return 'not on this body';
  if (key === 'ulook' && SMOOTH.includes(value) && !left('uskin', rules).includes('smooth')) return 'always smooth';
  if (key === 'ulook' && CLOSED.includes(value) && !left('uopen', rules).includes('none')) return "can't open";
  if (key === 'outline' && WHOLE.includes(value) && !left('str', rules).includes('single')) return 'only for leaves made of one blade';
  if (key === 'stalk' && value === 'none' && !left('str', rules).includes('single')) return 'only for leaves made of one blade';
  if (key === 'str' && value !== 'single' && left('stalk', rules).join() === 'none') return 'only one blade can do without a stalk';
  if (key === 'str' && value !== 'single' && left('outline', rules).every((v) => WHOLE.includes(v))) return 'disc, fan and star are one blade';
  return '';
}
/** Rules in words: "flower shape: bell, coat: never wool" */
export const describe = (rules: Record<string, Rule>) =>
  Object.entries(rules)
    .filter(([key]) => key in SETTINGS)
    .flatMap(([key, rule]) => Recipes.all(rule).map((r) => [key, r] as const))
    .map(([key, { mode, values }]) => `${SETTINGS[key].name.toLowerCase()}: ${mode === 'always' ? '' : `${MODES.find(([m]) => m === mode)![1].toLowerCase()} `}${values.map((v) => (SETTINGS[key].values[v] ?? v).toLowerCase()).join(' or ')}`)
    .join(', ');
