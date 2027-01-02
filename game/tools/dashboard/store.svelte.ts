// The recipes, labels, names, rules for stars, choices for single ones, numbers, texts, what was changed in the plant generator and the drafts for signs, as they are in content/. Every change is saved by itself and can be undone.
import { PlanetRules, type Label } from 'virtual:heavens';
import type { Names } from '../../src/game/naming.ts';
import { FIRST_NUMBERS, type Numbers } from '../../src/game/numbers.ts';
import type { Taste } from 'virtual:engine';
import type { Text, TextName } from '../../src/texts.ts';
import type { Drafts } from './signs.ts';
import type { Coming } from '../../src/game/stars.ts';
import type { Content, Recipe, StarRules } from '../../src/game/making.ts';

export type { Content, Recipe } from '../../src/game/making.ts';

export type Labels = Record<string, Label>;
export type Texts = Record<TextName, Text>;
interface All {
  content: Content;
  labels: Labels;
  names: Names;
  stars: StarRules;
  coming: Coming;
  numbers: Numbers;
  generator: Taste;
  texts: Texts;
  signs: Drafts;
}
// What each file holds
const FILES = { recipes: (all: All) => all.content, labels: (all: All) => all.labels, names: (all: All) => all.names, stars: (all: All) => all.stars, coming: (all: All) => all.coming, numbers: (all: All) => all.numbers, generator: (all: All) => all.generator, texts: (all: All) => all.texts, signs: (all: All) => all.signs };
type Name = keyof typeof FILES;
const NAMES = Object.keys(FILES) as Name[];
const urlOf = (name: Name) => `/content/${name}.json`;
const textOf = (what: unknown) => JSON.stringify(what, null, 2) + '\n';
const WAIT = 400; // after the last change, until it is saved
const TOGETHER = 1200; // changes to the same thing this quickly after each other are undone together

class Store {
  content = $state<Content>({ share: 0.67, recipes: [] });
  /** Replaced as a whole with every change, never changed inside: the rules for planets read them very often */
  labels = $state.raw<Labels>({});
  /** Replaced as a whole too */
  names = $state.raw<Names>({ first: [], second: [], stars: [] });
  stars = $state.raw<StarRules>({ seed: 0, planets: {}, kinds: [] });
  coming = $state.raw<Coming>({});
  numbers = $state.raw<Numbers>(structuredClone(FIRST_NUMBERS));
  generator = $state.raw<Taste>({ strange: 0.3, odds: {} });
  texts = $state.raw<Texts>({} as Texts);
  signs = $state.raw<Drafts>({ drafts: [] });
  state = $state<'loading' | 'saved' | 'saving' | 'failed' | 'elsewhere'>('loading');
  #past = $state.raw<string[]>([]);
  #future = $state.raw<string[]>([]);
  /** Of each file: its version, and what is in it */
  #files: Partial<Record<Name, { version: string; text: string }>> = {};
  get #loaded() {
    return NAMES.every((name) => this.#files[name]?.version);
  }
  get #all(): All {
    return { content: this.content, labels: this.labels, names: this.names, stars: this.stars, coming: this.coming, numbers: this.numbers, generator: this.generator, texts: this.texts, signs: this.signs };
  }
  #timer: ReturnType<typeof setTimeout> | undefined;
  #busy = false;
  #again = false;
  #last = { what: '', at: 0 };

  canUndo = $derived(this.#past.length > 0);
  canRedo = $derived(this.#future.length > 0);

  async load() {
    this.state = 'loading';
    try {
      const [content, labels, names, stars, coming, numbers, generator, texts, signs] = await Promise.all(
        NAMES.map(async (name) => {
          const answer = await fetch(urlOf(name), { cache: 'no-store' });
          if (!answer.ok) throw new Error(String(answer.status));
          const what: unknown = await answer.json();
          this.#files[name] = { version: answer.headers.get('etag') ?? '', text: textOf(what) };
          return what;
        }),
      );
      this.content = content as Content;
      this.labels = labels as Labels;
      this.names = names as Names;
      this.stars = stars as StarRules;
      this.coming = coming as Coming;
      this.numbers = numbers as Numbers;
      this.generator = generator as Taste;
      this.texts = texts as Texts;
      this.signs = signs as Drafts;
      this.#past = this.#future = [];
      this.#last = { what: '', at: 0 };
      this.state = 'saved';
    } catch {
      this.state = 'failed';
    }
  }

  /** what: names the thing that changes, so that typing a word is one step and not one per letter */
  change(what: string, how: (content: Content) => void) {
    this.#do(what, () => how(this.content));
  }
  /** Changes the labels: how gets a copy of them */
  changeLabels(what: string, how: (labels: Labels) => void) {
    this.#do(what, () => {
      const labels = structuredClone(this.labels);
      how(labels);
      this.labels = labels;
    });
  }
  /** Changes the names: how gets a copy of them */
  changeNames(what: string, how: (names: Names) => void) {
    this.#do(`names:${what}`, () => {
      const names = structuredClone(this.names);
      how(names);
      this.names = names;
    });
  }
  changeStars(what: string, stars: StarRules) {
    this.#do(`stars:${what}`, () => (this.stars = stars));
  }
  /** Changes what was chosen for single stars: how gets a copy of it */
  changeComing(what: string, how: (coming: Coming) => void) {
    this.#do(`coming:${what}`, () => {
      const coming = structuredClone(this.coming);
      how(coming);
      this.coming = coming;
    });
  }
  /** Changes the numbers: how gets a copy of them */
  changeNumbers(what: string, how: (numbers: Numbers) => void) {
    this.#do(`numbers:${what}`, () => {
      const numbers = structuredClone(this.numbers);
      how(numbers);
      this.numbers = numbers;
    });
  }
  /** Changes how likely things are in the plant generator: how gets a copy of it */
  changeGenerator(what: string, how: (generator: Taste) => void) {
    this.#do(`generator:${what}`, () => {
      const generator = structuredClone(this.generator);
      how(generator);
      this.generator = generator;
    });
  }
  /** Changes the texts: how gets a copy of them */
  changeTexts(what: string, how: (texts: Texts) => void) {
    this.#do(`texts:${what}`, () => {
      const texts = structuredClone(this.texts);
      how(texts);
      this.texts = texts;
    });
  }
  /** Changes the drafts for signs: how gets a copy of them */
  changeSigns(what: string, how: (signs: Drafts) => void) {
    this.#do(`signs:${what}`, () => {
      const signs = structuredClone(this.signs);
      how(signs);
      this.signs = signs;
    });
  }
  #do(what: string, how: () => void) {
    if (!this.#loaded) return; // nothing was loaded, so nothing may be saved over it
    const now = Date.now();
    if (what !== this.#last.what || now - this.#last.at > TOGETHER) this.#past = [...this.#past.slice(-199), JSON.stringify(this.#all)];
    this.#last = { what, at: now };
    this.#future = [];
    how();
    this.#later();
  }
  /** A new recipe, switched off: the game's planets shouldn't get half-finished ones. Gives back its id, or nothing if it couldn't be added */
  add(about: Partial<Recipe> = {}, after = '') {
    if (!this.#loaded) return '';
    const id = crypto.randomUUID().slice(0, 8);
    this.change(`add:${id}`, ({ recipes }) => {
      const at = recipes.findIndex((r) => r.id === after);
      recipes.splice(at < 0 ? recipes.length : at + 1, 0, { name: 'New recipe', idea: '', labels: [], with: [], without: [], when: {}, rules: {}, ...about, on: false, id });
    });
    return id;
  }
  /** A new label. No planet gets it before it has a recipe */
  addLabel(group: string) {
    if (!this.#loaded) return '';
    const id = `l-${crypto.randomUUID().slice(0, 8)}`;
    this.changeLabels(`add:${id}`, (labels) => (labels[id] = { name: 'New label', in: group }));
    return id;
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
    const now = JSON.stringify(this.#all);
    if (back) [this.#past, this.#future] = [from.slice(0, -1), [...this.#future, now]];
    else [this.#past, this.#future] = [[...this.#past, now], from.slice(0, -1)];
    ({ content: this.content, labels: this.labels, names: this.names, stars: this.stars, coming: this.coming, numbers: this.numbers, generator: this.generator, texts: this.texts, signs: this.signs } = JSON.parse(from.at(-1)!) as All);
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
      this.state = 'saving';
      for (const name of NAMES) {
        const file = this.#files[name]!;
        const text = textOf(FILES[name](this.#all));
        if (text === file.text) continue;
        const answer = await fetch(urlOf(name), { method: 'PUT', headers: { 'content-type': 'application/json', 'if-match': file.version }, body: text });
        if (!answer.ok) {
          this.state = answer.status === 412 ? 'elsewhere' : 'failed';
          break;
        }
        this.#files[name] = { version: answer.headers.get('etag') ?? '', text };
      }
      if (this.state === 'saving' && !this.#again) this.state = 'saved';
    } catch {
      this.state = 'failed';
    }
    this.#busy = false;
    if (this.#again && this.state !== 'elsewhere') this.#later();
  }
}
export const store = new Store();
PlanetRules.use(() => store.labels);
