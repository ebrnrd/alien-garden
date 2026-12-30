// Plants for the diary of a new game, so there is something to look at. Invented, and only for the time of the prototype: the other players know nothing about them.
//   examples(known, t, id): known(star): plants that are discovered there;  id(): the next free number
import { SOILS, type Setting, type Settings, wetness } from './settings.ts';
import type { Day, Plant } from './game.svelte.ts';
import { speciesOf } from './planets.ts';
import { say } from '../texts.ts';

type Past = Plant & { how: 'grown' | 'dead' | 'removed' };
const DAY = 24 * 36e5;

/** Always the same numbers for the same species, 0 to 1 */
const chance = (key: string, i: number) => {
  let h = 2166136261 + i * 977;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
};
const letter = (q: number) => (q > 0.94 ? 'S' : q > 0.82 ? 'A' : q > 0.66 ? 'B' : q > 0.48 ? 'C' : 'D');

/** cares: how well each day went. degrees: how far the temperature was from the usual one, day by day */
function past(key: string, cares: number[], degrees: number[], planted: number, id: number, how: Past['how']): Past {
  const [cold, warm] = speciesOf(key).planet.range;
  const usual = Math.max(1, Math.round((cold + warm) / 2));
  let now: Settings = { temperature: usual + degrees[0], light: 35 + Math.round(chance(key, 1) * 45), humidity: 30 + Math.round(chance(key, 2) * 45), soil: 1 + Math.floor(chance(key, 3) * (SOILS.length - 2)) };
  const days = cares.map((care, i): Day => {
    const before = now;
    const after = { ...now, temperature: usual + (degrees[i] ?? degrees.at(-1)!) };
    if (i === 2 && care < 0.8) after.humidity = Math.max(0, now.humidity - 15);
    const morning = planted + i * DAY + 5e5;
    const edits: Day['edits'] = {};
    const edit = (what: Setting, unit: string, steps: number[]) => (edits[what] = steps.slice(1).map((v, j) => ({ at: morning + j * 138e5, from: `${steps[j]}${unit}`, text: `${v}${unit}` })));
    if (after.temperature !== before.temperature) edit('temperature', '°', i % 2 ? [before.temperature, before.temperature + 3, after.temperature] : [before.temperature, after.temperature]);
    if (after.humidity !== before.humidity) edit('humidity', '%', [before.humidity, after.humidity]);
    const wet = care < 0.3 ? 30 : i % 3 === 2 ? 50 : 70;
    const water = wetness(wet);
    if (wet === 70) edits.water = [{ at: morning + 6e4, text: say('settings.watered') }];
    now = after;
    return { before, after, water, care, measured: DAY, edits };
  });
  const quality = cares.reduce((a, b) => a + b, 0) / cares.length;
  return { id, key, unknown: false, planted, last: planted + days.length * DAY, hours: days.length * 24, days, how, ...(how === 'grown' ? { result: { letter: letter(quality), quality } } : {}) };
}

export function examples(known: (star: number) => string[], t: number, id: () => number): Past[] {
  const some = (star: number, n: number) => known(star).filter((_, i, all) => i % Math.max(1, Math.floor(all.length / n)) === 0).slice(0, n);
  const [a, b, c, d] = some(3, 4);
  const second = some(2, 9);
  const first = some(1, 6);
  const plan: [string | undefined, number[], number[], Past['how']?][] = [
    [a, [1, 1, 0.9, 0.85, 1, 1], [0, 0, 0, 4, 1]],
    [b, [0.8, 1, 0.6, 0.9, 0.8], [0, 0, 6]],
    [a, [1, 0.9, 0.6, 0.35, 0.7, 0.9], [-2, -2, -2, 9, 2]],
    [c, [0.9, 0.8, 1, 0.7], [0, 0, 0, -5]],
    [a, [0.9, 0.5, 0.2, 0.35, 0.4, 0.6], [-8, -8, 12, 12, 8]],
    [c, [0.7, 0.3, 0.1, 0.05], [14], 'dead'],
    [d, [1, 0.95, 1, 1, 0.95], [0]],
    ...second.map((key, i): (typeof plan)[number] => [key, [0.9, 1, 0.6 + i * 0.04, 0.8, 0.5 + i * 0.05], [0, i - 4]]),
    [second[0], [0.6, 0.4, 0.5, 0.3, 0.5], [11]],
    ...first.map((key, i): (typeof plan)[number] => [key, [0.7, 0.5 + i * 0.07, 0.8, 0.6], [5, 0]]),
  ];
  return plan.flatMap(([key, cares, degrees, how = 'grown'], i) => (key ? [past(key, cares, degrees, t - (8 + i) * DAY, id(), how)] : []));
}
