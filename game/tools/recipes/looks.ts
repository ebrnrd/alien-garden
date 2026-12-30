// What a label can ask for in the picture of its planets, in words. The numbers are the ones of prototype/planet-style/rules.js.
import { PlanetRules, type Label, type Look } from 'virtual:heavens';

/** One of several, or left to chance */
export const CHOICES: { name: string; tip: string; options: [text: string, look: Look][] }[] = [
  { name: 'Colour of the clouds', tip: 'White, a colour of the planet, or dark like before a storm.', options: [['White', { tint: 'white' }], ['Tinted', { tint: 'tinted' }], ['Dark', { tint: 'dark' }]] },
  { name: 'Height of the clouds', tip: 'How far the clouds rise above the ground.', options: [['Flat', { deep: 0 }], ['Thick', { deep: 1 }], ['Towering', { deep: 2 }]] },
  { name: 'Speed of the clouds', tip: 'How fast the clouds move across the planet.', options: [['Fast', { wind: 2 }], ['Very fast', { wind: 3 }], ['Racing', { wind: 4 }]] },
  { name: 'Air around it', tip: 'The dotted glow around the edge of the planet.', options: [['None to be seen', { air: 0 }], ['Narrow', { air: 0.06 }], ['Wide', { air: 0.12 }], ['Very wide', { air: 0.14 }]] },
  { name: 'Shade', tip: 'How much of the planet lies in the dark.', options: [['None', { shade: 'none' }], ['Thin', { shade: 'thin' }], ['Wide', { shade: 'wide' }], ['Half in the dark', { shade: 'night' }]] },
  { name: 'How it turns', tip: 'How fast the planet turns around itself.', options: [['Not at all', { spin: 0 }], ['Slowly', { spin: 0.2 }], ['Fast', { spin: 2 }]] },
  { name: 'Moon', tip: 'Whether a moon goes around it, and how large it is.', options: [['None', { moons: 0 }], ['One', { moons: 1 }], ['Large', { moons: 1, moon: 1.6 }], ['Very large', { moons: 1, moon: 2.2 }]] },
  { name: 'Strength of its colours', tip: 'From almost grey to very strong. It counts for the whole planet.', options: [['Almost grey', { vivid: 0.05 }], ['Pale', { vivid: 0.07 }], ['Medium', { vivid: 0.1 }], ['Strong', { vivid: 0.15 }], ['Very strong', { vivid: 0.19 }]] },
];
/** From and to, in hundredths */
export const RANGES: { key: 'cover' | 'ice' | 'plants'; name: string; tip: string; most: number; start: [number, number] }[] = [
  { key: 'cover', name: 'Sky under clouds', tip: 'How much of the sky the clouds cover.', most: 90, start: [0.25, 0.45] },
  { key: 'ice', name: 'Ice, from the poles', tip: 'How far the ice reaches from the poles. Zero on both sides: never any ice.', most: 60, start: [0.2, 0.35] },
  { key: 'plants', name: 'Land with plants', tip: 'How much of the land is covered by plants, seen from far away. It doesn\'t change the plants themselves.', most: 70, start: [0.3, 0.5] },
];
export const SWITCHES: { name: string; tip: string; look: Look }[] = [
  { name: 'The coast floods and dries', tip: 'The sea moves far in and out. Only on Continents and Rivers.', look: { tide: 0.42 } },
  { name: 'Lightning', tip: 'Flashes in the clouds.', look: { bolts: 1 } },
  { name: 'Fires and burnt land', tip: 'Burning and black patches among the plants.', look: { burn: 1 } },
  { name: 'Frost at night, gone by day', tip: 'White frost on the dark side that melts in the light.', look: { frost: true } },
  { name: 'Ice on the dark side, not at the poles', tip: 'For planets that always show their star the same side.', look: { cold: 'night' } },
];
export const LISTS = [
  { key: 'ground', name: 'Ground', tip: 'What the surface is like. With several, each planet gets one of them. Labels that agree on one share it; otherwise the first one wins.', values: PlanetRules.GROUNDS },
  { key: 'clouds', name: 'Clouds', tip: 'The kind of clouds. With several, each planet gets one of them.', values: PlanetRules.CLOUDS },
] as const;

type Key = keyof Look;
export const has = (look: Look = {}, part: Look) => (Object.keys(part) as Key[]).every((key) => look[key] === part[key]);
/** Which option it is now: the one that says the most. -1: chance, -2: something in between, made by hand in the file */
export function chosen({ options }: (typeof CHOICES)[number], look: Look = {}) {
  const keys = [...new Set(options.flatMap(([, part]) => Object.keys(part) as Key[]))];
  if (keys.every((key) => look[key] === undefined)) return -1;
  const at = options.findIndex(([, part]) => keys.every((key) => look[key] === part[key]));
  return at < 0 ? -2 : at;
}
/** Takes away what these parts settle, and adds one of them */
export function put(label: Label, away: Look[], part: Look = {}) {
  const look: Look = { ...label.look };
  for (const key of away.flatMap((a) => Object.keys(a) as Key[])) delete look[key];
  Object.assign(look, part);
  // The rules read the clouds before how much of the sky they cover
  const { ground, clouds, cover, ...rest } = look;
  const all: Look = { ...(ground && { ground }), ...(clouds && { clouds }), ...(cover && { cover }), ...rest };
  if (Object.keys(all).length) label.look = all;
  else delete label.look;
}
/** What it asks for that can't be seen as things are */
export function unseen({ look = {}, hue }: Label): string[] {
  const out: string[] = [];
  const only = (list: string[] | undefined, ...values: string[]) => list?.every((v) => values.includes(v));
  if (hue?.of === 'clouds' && look.tint !== 'tinted') out.push('The colour of the clouds hardly shows, because they aren\'t tinted.');
  if (look.tide && !(look.ground?.length && only(look.ground, 'land', 'rivers'))) out.push('Coasts are only on Continents and Rivers. Other grounds show no tide.');
  if (only(look.clouds, 'none') && (look.cover || look.tint || look.deep !== undefined || look.wind)) out.push('It has no clouds, so what it asks of them doesn\'t show.');
  if (look.cold && look.ice?.[1] === 0) out.push('There is no ice for the dark side.');
  return out;
}
