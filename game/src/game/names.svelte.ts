// Naming a plant: everybody who discovered it votes. The words are in content/names.json; the proposals and the votes of the others come from World.
// The rules (docs/game_design.md, "Naming a plant"): the name with the most votes is the plant's name at any moment, and final four days after the first proposal.
import { names } from 'virtual:content';
import { World } from 'virtual:engine';
import { clock, DAY, game, HOUR, now, save } from './game.svelte.ts';
import { say } from '../texts.ts';

export const WORDS = names;

/** Can the player vote on its name? Only discoverers can, once they have seen the whole life of their plant */
export const isOpen = (species: string) => (void clock.now, clock.now < World.lastVote(species) && game.past.some((x) => x.key === species && x.first));
export const proposals = (species: string) => (void clock.now, World.rows(species));
/** The name the player votes for */
export const voteOf = (species: string) => (void clock.now, World.yours(species).vote);
/** Another plant that has this name already, or for which it is proposed */
export function usedBy(name: string, species: string): string | undefined {
  void clock.now;
  const other = World.taken().get(name);
  return other === species ? undefined : other;
}
/** How much time is left, in words. Nothing as long as nobody has proposed a name */
export function timeLeft(species: string): string {
  const left = World.lastVote(species) - clock.now;
  if (left === Infinity) return '';
  const hours = Math.max(1, Math.ceil(left / HOUR));
  return left > DAY ? say('naming.days', { count: Math.ceil(left / DAY) }) : say('naming.hours', { count: hours });
}

function tell(what: 'vote' | 'propose', species: string, name: string) {
  const done = World.act(now(), what, species, name);
  clock.now = now();
  save();
  return done;
}
export const vote = (species: string, name: string) => tell('vote', species, name);
/** False if somebody else has just taken the name */
export const propose = (species: string, name: string) => tell('propose', species, name);
/** A name the player proposed but nobody votes for any more becomes free again */
export function tidy(species: string) {
  const { vote, own } = World.yours(species);
  if (!own || own === vote) return;
  World.act(now(), 'tidy', species);
  save();
}
