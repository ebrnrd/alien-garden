// Names. The author's are in content/names.json: sets of a star and its planets, and the words that players name plants with. Where the sets run out, this rule invents one.
//   suggest(seed, taken, turns): a set. The names of one star are made of the same few sounds, so they belong together
//   nextSet(names, used, seed): the first set of the author's that isn't used yet, or an invented one
import { PlantGen } from 'virtual:engine';

export interface NameSet {
  star: string;
  /** From the nearest to its star to the furthest. As many as a star can have; one with fewer planets leaves the last names unused */
  planets: string[];
}
export interface Names {
  /** The two parts of a plant's name */
  first: string[];
  second: string[];
  /** New stars take them in this order */
  stars: NameSet[];
}
export const PLANETS = 4; // the most a star can have. How many it does have isn't decided here
export const LONGEST = 10; // letters there is room for beside a planet on a phone

const SOFT = ['l', 'm', 'n', 'r', 'v', 's', 'th'];
const HARD = ['t', 'd', 'k', 'p', 'b', 'g', 'h', 'f', 'z', 'y'];
const VOWELS = ['a', 'e', 'i', 'o', 'u'];
const TWO = ['ia', 'ea', 'ae', 'io', 'ua'];
const END = ['n', 'r', 's', 'l', 'm', 'th', 'x', 'k'];
// Parts that mean something unpleasant, and whole names that exist already
const NEVER = /(.)\1|(..)\2|^.?[^aeiou]{3}|[aeiou]{3}|ass|anal|anus|arse|tit|cum|cun|coc|kok|dik|dic|fuk|fag|nig|neg|pis|pus|pen[iu]|poo|pup|rap|rep|sex|shit|slut|hor[ae]|nazi|hit[le]|porn|vag|tur?d|kill|dead|die|nud|sper|urin|fek|fec|isis|aids|slav|gas$/;
const EXIST = new Set('mars venus terra earth saturn uranus pluto titan luna solar sirius vega moon human robot banana tomato potato panama havana korea kenya nepal peru iran israel hanoi milan turin torino paris susan simon martin robin helen karen sarah david peter maria marina diana nora lena lisa melon lemon demon salon baron salad satan basil motel hotel vegan zulu nemo nero mali roma lima sofia maya tiara idea area media opera vera leah'.split(' '));

export const wordsOf = ({ star, planets }: NameSet) => [star, ...planets];
const plain = (name: string) => name.trim().toLowerCase();
export const isWhole = (set: NameSet) => set.planets.length === PLANETS && new Set(wordsOf(set).map(plain)).size === PLANETS + 1 && wordsOf(set).every((name) => name.trim());

/** turns: for the star and each planet, how often another name was wished for */
export function suggest(seed: string, taken: Iterable<string> = [], turns: number[] = []): NameSet {
  const R = PlantGen.rndOf(`names-${seed}`);
  const some = <T>(what: string, from: T[], count: number) => from.map((item, i) => ({ item, at: R(`${what}:${i}`) })).sort((a, b) => a.at - b.at).slice(0, count).map(({ item }) => item);
  const begin = [...some('soft', SOFT, 4), ...some('hard', HARD, 2)];
  const vowels = some('vowels', VOWELS, 3);
  const end = some('end', END, 2);
  const avoid = new Set([...taken].map(plain));
  const names: string[] = [];
  for (let slot = 0; slot <= PLANETS; slot++) {
    let left = turns[slot] ?? 0;
    for (let t = 0; ; t++) {
      const roll = (what: string) => R(`${slot}:${t}:${what}`);
      const pick = (what: string, from: string[]) => from[Math.floor(roll(what) * from.length)];
      const count = roll('count') < 0.7 ? 2 : 3;
      let name = roll('open') < 0.2 ? pick('first', vowels) : '';
      const last = roll('end');
      for (let i = 0; i < count; i++) name += pick(`begin${i}`, begin) + (i < count - 1 ? pick(`vowel${i}`, vowels) : last < 0.2 ? pick('two', TWO) : pick('vowel', vowels) + (last < 0.6 ? pick('coda', end) : ''));
      const sounds = name.match(/th|[^aeiou]/g) ?? [];
      const clear = t > 400 || !names.some((other) => other[0] === name[0] || other.slice(-3) === name.slice(-3)); // easy to tell apart
      if (name.length < 4 || name.length > 8 || NEVER.test(name) || EXIST.has(name) || avoid.has(name) || names.includes(name) || !clear) continue;
      if (new Set(sounds).size < sounds.length) continue; // no sound twice, which gets clumsy
      if (left-- > 0) continue;
      names.push(name);
      break;
    }
  }
  const [star, ...planets] = names.map((name) => name[0].toUpperCase() + name.slice(1));
  return { star, planets };
}

export function nextSet({ stars }: Names, used: NameSet[], seed: string): NameSet {
  const taken = new Set(used.flatMap(wordsOf).map(plain));
  const next = stars.find((set) => isWhole(set) && !wordsOf(set).some((name) => taken.has(plain(name))));
  // An invented one also stays away from names that are still to come
  return next ? { star: next.star.trim(), planets: next.planets.map((name) => name.trim()) } : suggest(seed, [...taken, ...stars.flatMap(wordsOf)]);
}
