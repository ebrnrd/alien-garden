// Which problem shows which signs on a plant, as drafts to try out (content/signs.json). Nothing here changes the game: what it does now comes from the engine and can only be looked at and copied.
import { Signs } from 'virtual:engine';
import type { Texts } from './store.svelte.ts';

export const CAUSES = [
  { id: 'cold', about: 'Heat', short: 'Cold', name: 'Too cold' },
  { id: 'hot', about: 'Heat', short: 'Hot', name: 'Too hot' },
  { id: 'dark', about: 'Light', short: 'Dark', name: 'Too dark' },
  { id: 'bright', about: 'Light', short: 'Bright', name: 'Too bright' },
  { id: 'dry', about: 'Water', short: 'Little', name: 'Too little water' },
  { id: 'wet', about: 'Water', short: 'Much', name: 'Too much water' },
  { id: 'dryair', about: 'Air', short: 'Dry', name: 'Air too dry' },
  { id: 'damp', about: 'Air', short: 'Damp', name: 'Air too damp' },
  { id: 'poor', about: 'Soil', short: 'Poor', name: 'Soil too poor' },
  { id: 'rich', about: 'Soil', short: 'Rich', name: 'Soil too rich' },
] as const;
export type Cause = (typeof CAUSES)[number]['id'];
export const PARTS = [
  { id: 'leaves', name: 'Leaves' },
  { id: 'stem', name: 'Stem' },
  { id: 'roots', name: 'Roots' },
  { id: 'whole', name: 'Whole plant' },
] as const;
export type Part = (typeof PARTS)[number]['id'];
/** What a plant needs to have to show a sign */
export const KINDS = [
  { id: 'broad', name: 'Broad leaves' },
  { id: 'thin', name: 'Thin leaves' },
  { id: 'woody', name: 'Woody' },
  { id: 'cactus', name: 'Cactus' },
] as const;
export type Kind = (typeof KINDS)[number]['id'];

export interface Sign {
  /** The same as in the engine, if it is drawn already */
  id: string;
  name: string;
  part: Part;
  causes: Cause[];
  on: Kind[];
  note: string;
}
export interface Draft {
  id: string;
  name: string;
  signs: Sign[];
}
export interface Drafts {
  drafts: Draft[];
}

const ALL: Kind[] = ['broad', 'thin', 'woody', 'cactus'];
const LEAFY: Kind[] = ['broad', 'thin', 'woody'];
/** The signs the engine can draw: where they are, and on which plants */
const DRAWN: [id: string, part: Part, on: Kind[]][] = [
  ['droop', 'leaves', LEAFY],
  ['roll', 'leaves', ['broad', 'woody']],
  ['edges', 'leaves', ['broad', 'woody']],
  ['tips', 'leaves', LEAFY],
  ['leafDark', 'leaves', LEAFY],
  ['drop', 'leaves', LEAFY],
  ['veins', 'leaves', LEAFY],
  ['beads', 'leaves', LEAFY],
  ['dull', 'leaves', ALL],
  ['bleach', 'leaves', ALL],
  ['old', 'leaves', ALL],
  ['stemDark', 'stem', ['woody', 'cactus']],
  ['base', 'stem', ALL],
  ['crack', 'stem', ['woody', 'cactus']],
  ['crease', 'stem', ['cactus']],
  ['rot', 'stem', ['cactus']],
  ['rootDark', 'roots', ALL],
  ['rootTips', 'roots', ALL],
  ['rootThin', 'roots', ALL],
  ['lean', 'whole', ALL],
  ['mould', 'stem', ALL],
  ['dieback', 'stem', ALL],
  ['airRoots', 'stem', ALL],
  ['sap', 'stem', ALL],
];
export const isDrawn = (id: string) => DRAWN.some(([drawn]) => drawn === id);
/** What the game does now */
export const now = (texts: Texts): Draft => ({
  id: 'game',
  name: 'In the game',
  signs: DRAWN.map(([id, part, on]) => ({ id, name: (texts as Record<string, { text: string }>)[`signs.${id}`]?.text ?? id, part, on, causes: CAUSES.map((c) => c.id).filter((c) => Signs.causes(id).includes(c)), note: '' })).filter((x) => x.causes.length),
});

/** A sign with fewer causes gives the answer away, one with more says hardly anything */
export const FEWEST = 2;
export const MOST = 4;

export interface Balance {
  /** Signs of a cause on each part */
  on: Record<Cause, Record<Part, number>>;
  total: Record<Cause, number>;
  /** How many signs two causes have in common */
  shared: Record<Cause, Record<Cause, number>>;
  /** Everything the first one shows could also be the second */
  hidden: [Cause, Cause][];
  /** Causes that are possible after seeing one sign, on average */
  one: number;
  /** How often two signs of the same problem leave only one cause, 0 to 1 */
  two: number;
}
export function weigh(signs: Sign[]): Balance {
  const each = <T,>(make: (c: Cause) => T) => Object.fromEntries(CAUSES.map(({ id }) => [id, make(id)])) as Record<Cause, T>;
  const of = each((c) => signs.filter((s) => s.causes.includes(c)));
  const shared = each((a) => each((b) => of[a].filter((s) => s.causes.includes(b)).length));
  const used = signs.filter((s) => s.causes.length);
  let pairs = 0;
  let clear = 0;
  used.forEach((a, i) => {
    for (const b of used.slice(i + 1)) {
      const left = a.causes.filter((c) => b.causes.includes(c)).length;
      if (left) pairs++;
      if (left === 1) clear++;
    }
  });
  return {
    on: each((c) => Object.fromEntries(PARTS.map(({ id }) => [id, of[c].filter((s) => s.part === id).length])) as Record<Part, number>),
    total: each((c) => of[c].length),
    shared,
    hidden: CAUSES.flatMap(({ id: a }) => CAUSES.filter(({ id: b }) => a !== b && of[a].length && shared[a][b] === of[a].length).map(({ id: b }): [Cause, Cause] => [a, b])),
    one: used.reduce((sum, s) => sum + s.causes.length, 0) / (used.length || 1),
    two: clear / (pairs || 1),
  };
}
