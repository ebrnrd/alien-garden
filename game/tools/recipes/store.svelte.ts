// The recipes, as they are in content/recipes.json. Every change is saved by itself and can be undone.
import type { Rule } from 'virtual:engine';

export interface Recipe {
  id: string;
  name: string;
  /** How these plants live */
  idea: string;
  /** Switched off: no planet uses it */
  on: boolean;
  /** Planets with any of these labels can have it. None: no planet uses it yet */
  labels: string[];
  /** Only together with all of these labels, and never with one of those */
  with: string[];
  without: string[];
  /** Only in these climates. What isn't named doesn't matter */
  when: Record<string, string[]>;
  rules: Record<string, Rule>;
}
export interface Content {
  /** How many of a planet's plants follow a recipe, 0 to 1 */
  share: number;
  recipes: Recipe[];
}

const URL_ = '/content/recipes.json';
const WAIT = 400; // after the last change, until it is saved
const TOGETHER = 1200; // changes to the same thing this quickly after each other are undone together

class Store {
  content = $state<Content>({ share: 0.67, recipes: [] });
  state = $state<'loading' | 'saved' | 'saving' | 'failed' | 'elsewhere'>('loading');
  #past = $state.raw<string[]>([]);
  #future = $state.raw<string[]>([]);
  #version = '';
  #timer: ReturnType<typeof setTimeout> | undefined;
  #busy = false;
  #again = false;
  #last = { what: '', at: 0 };

  canUndo = $derived(this.#past.length > 0);
  canRedo = $derived(this.#future.length > 0);

  async load() {
    this.state = 'loading';
    try {
      const answer = await fetch(URL_, { cache: 'no-store' });
      if (!answer.ok) throw new Error(String(answer.status));
      this.content = (await answer.json()) as Content;
      this.#version = answer.headers.get('etag') ?? '';
      this.#past = this.#future = [];
      this.#last = { what: '', at: 0 };
      this.state = 'saved';
    } catch {
      this.state = 'failed';
    }
  }

  /** what: names the thing that changes, so that typing a word is one step and not one per letter */
  change(what: string, how: (content: Content) => void) {
    if (!this.#version) return; // nothing was loaded, so nothing may be saved over it
    const now = Date.now();
    if (what !== this.#last.what || now - this.#last.at > TOGETHER) this.#past = [...this.#past.slice(-199), JSON.stringify(this.content)];
    this.#last = { what, at: now };
    this.#future = [];
    how(this.content);
    this.#later();
  }
  undo() {
    this.#step(true);
  }
  redo() {
    this.#step(false);
  }
  #step(back: boolean) {
    const from = back ? this.#past : this.#future;
    if (!from.length) return;
    const now = JSON.stringify(this.content);
    if (back) [this.#past, this.#future] = [from.slice(0, -1), [...this.#future, now]];
    else [this.#past, this.#future] = [[...this.#past, now], from.slice(0, -1)];
    this.content = JSON.parse(from.at(-1)!) as Content;
    this.#last = { what: '', at: 0 };
    this.#later();
  }

  #later() {
    if (this.state === 'elsewhere') return;
    this.state = 'saving';
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.save(), WAIT);
  }
  async save() {
    clearTimeout(this.#timer);
    if (this.#busy) {
      this.#again = true;
      return;
    }
    this.#busy = true;
    this.#again = false;
    try {
      const answer = await fetch(URL_, { method: 'PUT', headers: { 'content-type': 'application/json', 'if-match': this.#version }, body: JSON.stringify(this.content, null, 2) + '\n' });
      if (answer.status === 412) this.state = 'elsewhere';
      else if (!answer.ok) this.state = 'failed';
      else {
        this.#version = answer.headers.get('etag') ?? '';
        this.state = 'saved';
      }
    } catch {
      this.state = 'failed';
    }
    this.#busy = false;
    if (this.#again && this.state !== 'elsewhere') this.#later();
  }
}
export const store = new Store();
