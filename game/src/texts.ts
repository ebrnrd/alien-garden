// Every word that players read, from content/texts.json. The recipe tool changes them (its page Texts); names of plants, labels and kinds of stars have pages of their own.
//   say('seeds.full')                   the text with this name
//   say('naming.votes', { count: 3 })   puts values in the place of {count}. With a count of 1 it takes the entry's own words for one, if it has any
import { texts } from 'virtual:content';

export type TextName = keyof typeof import('../../content/texts.json');
export interface Text {
  /** Where players see it: for whoever writes it */
  where: string;
  text: string;
  /** The same for exactly one */
  one?: string;
  /** What the game can put in it, as {name} */
  with?: string[];
}

export function say(name: TextName, values: Record<string, string | number> = {}): string {
  const { text, one } = texts[name];
  return (values.count === 1 && one ? one : text).replace(/\{(\w+)\}/g, (all, what: string) => String(values[what] ?? all));
}
