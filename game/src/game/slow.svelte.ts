// The second slow test (scripts/slow-test.ts): real days, no skipping, its own save. In the game itself SLOW is false and nothing here is used.
//   visited(): notes a visit, when the page is opened or comes back after a while;  testData(): everything needed to look into the test elsewhere, as text
import { game, type Plant } from './game.svelte.ts';
import { speciesOf } from './planets.ts';
import { SLOW } from './mode.ts';

const VISITS = 'cosmic-garden-slow-visits';
const APART = 30 * 6e4; // a shorter break is still the same visit
interface Visit {
  from: number;
  to: number;
  /** What each plant showed when the player came */
  plants: { id: number; grown: number; signs: unknown }[];
}
function read(): Visit[] {
  try {
    return JSON.parse(localStorage.getItem(VISITS) ?? '[]');
  } catch {
    return [];
  }
}
export function visited() {
  if (!SLOW || document.hidden) return;
  const visits = read();
  const t = Date.now();
  const last = visits.at(-1);
  if (last && t - last.to < APART) last.to = t;
  else visits.push({ from: t, to: t, plants: game.cases.flatMap(({ plant }) => (plant?.life ? [{ id: plant.id, grown: (plant.life as { t?: number }).t ?? 0, signs: (plant.life as { signs?: unknown }).signs }] : [])) });
  try {
    localStorage.setItem(VISITS, JSON.stringify(visits));
  } catch {
    // Not remembered: the plants themselves tell most of it
  }
}
export function testData(): string {
  const full = (plant: Plant) => {
    const { made, planet, days } = speciesOf(plant.key);
    return { ...$state.snapshot(plant), species: { made, days, range: planet.range, light: planet.light, hard: planet.hard } };
  };
  return JSON.stringify({ test: 2, at: Date.now(), world: $state.snapshot(game.world), visits: read(), cases: game.cases.map((c) => ({ stage: c.stage, settings: $state.snapshot(c.settings), plant: c.plant && full(c.plant) })), past: game.past.map((p) => ({ how: p.how, ...full(p) })) });
}
