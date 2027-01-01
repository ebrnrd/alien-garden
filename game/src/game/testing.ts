// Only for testing, not part of the game.
import { World } from 'virtual:engine';
import { DAY, game, newDay, now, save, sync } from './game.svelte.ts';

/** The species of this star that others are voting on right now and the player hasn't discovered: the one with the most proposals */
function votedOn(): string | undefined {
  const star = World.starAt(now());
  const grown = [...game.past, ...game.cases.flatMap((c) => c.plant ?? [])].map((p) => p.key);
  return World.planets(star)
    .flatMap((p) => World.known(star, p))
    .filter((key) => World.rows(key).length && World.lastVote(key) > now() && !grown.includes(key))
    .sort((a, b) => World.rows(b).length - World.rows(a).length)[0];
}
export const canDiscover = () => game.cases.some((c) => c.stage === 'empty') && !!votedOn();
/** Puts a fully grown plant into a free case that has proposals for its name already, as if it had been planted before anybody knew it */
export function discover() {
  const key = votedOn();
  const at = game.cases.findIndex((c) => c.stage === 'empty');
  if (!key || at < 0) return;
  const c = game.cases[at];
  const planted = World.since(key) - (World.days(key) + 0.5) * DAY;
  World.act(now(), 'take', key);
  c.stage = 'growing';
  c.plant = { id: game.next++, key, unknown: true, planted, last: planted, hours: 0, days: [newDay(c)], example: true };
  game.at = at;
  sync();
  save();
}
