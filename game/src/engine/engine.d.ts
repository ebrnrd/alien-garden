// What the game knows about the drawing code (scripts/engine-plugin.ts). Only what is used is described here.
declare module 'virtual:engine' {
  /** Size of a plant's canvas in plant pixels, and the row where the ground is. It is wider than a case (CASE_WIDTH in pictures.ts): branches may reach over its sides */
  export const CW: number;
  export const CH: number;
  export const GROUND: number;

  export type SettingKey = 'temp' | 'light' | 'hum' | 'water' | 'soil';
  export type Values = Record<SettingKey, number>;

  /** A plant as it was invented: its shape and what it is like. Always the same for the same species and sibling */
  export interface Shape {
    /** Its flowers give off light, and how strong */
    glow?: string;
    gen: { tol: Values };
    uplan: { none?: boolean };
    kin?: Shape;
    plan?: unknown;
    fplan?: unknown;
    flower?: unknown;
    wants?: Values;
    days?: { grow: number; fruit: number; fade: number };
    /** Only in the slow test: Case.shoot */
    shoot?: number;
  }
  /** A plant's life so far, as the care rules keep it */
  export interface Life {
    hours: number;
    /** How far it has grown, and its fruit, 0 to 1 */
    t: number;
    f: number;
    life: { s: number; dead: boolean };
    care: { v: number };
    signs?: Record<string, number>;
    log: unknown[];
  }
  /** The same as numbers and lists only, for saving */
  export type PackedLife = Record<string, unknown>;
  export interface CaseLife {
    set: Values;
    air: Values;
    plant: Life;
  }
  /** How a plant was at the end of a day, for looking back at its life */
  export type Mark = Record<string, unknown>;

  /** The top of the soil: how far it rises above the ground line, for every plant pixel of width */
  export interface Surface {
    rise: Float32Array;
    seed: number;
  }
  export const Ground: { wild(x: number, seed: number): number };

  /** A plant drawn on a canvas, which can move */
  export interface View {
    canvas: HTMLCanvasElement;
    W: number;
    H: number;
    PX: number;
    p: Shape;
    t: number;
    fruit: number;
    wet: number;
    /** How dark its case is, 0 to 1. Glowing flowers show it */
    dark?: number;
    hang: number;
    clear: boolean;
    /** Its stems are only drawn again once they have moved by about a dot. For a large plant that has to follow the hand at once */
    quick?: boolean;
    live: boolean;
    ps: unknown;
    surface: Surface;
    signs: { S: { still?: boolean } };
  }

  export const Case: {
    SPEED: number;
    /** Plants made with plant() live at the pace of the slow test. Call it once, before any is made */
    week(): void;
    make(byHand: boolean): CaseLife;
    sow(c: CaseLife, key: string, id: number): void;
    live(c: CaseLife, shape: Shape, view: View, hours: number): void;
    grown(life: Life, shape: Shape, view: View): boolean;
    harm(c: CaseLife, shape: Shape): number;
    sense(c: CaseLife, shape: Shape): void;
    trouble(c: CaseLife, shape: Shape, hours: number): void;
    pack(life: Life): PackedLife;
    unpack(life: PackedLife): Life;
    /** Only in the slow test: how far a plant has grown when its shoot can be seen, 0 to 1 */
    shoot?(shape: Shape): number;
    /** Everything a plant is made of, from any words. The slow test and the guide use it */
    plant(seed: string): Shape;
  };
  export const Life: {
    make(): { s: number };
    LIMIT: number;
    DAYS: { herb: { fade: number } };
    times(gen: Shape['gen'], seed: string): { fade: number };
  };
  export const Grade: {
    of(life: Life, tolerance: Values): { all: string };
    points(life: Life, tolerance: Values): { all: number };
  };
  export const Signs: {
    follow(view: View, signs: Life['signs'], atOnce?: boolean): void;
    restless(view: View): boolean;
    /** Which problems can cause a sign, on any plant */
    causes(sign: string): string[];
    attach(view: GuideView): void;
    /** Shows just these signs, whatever the problems are */
    alone(view: GuideView, signs: Record<string, number>): void;
  };
  export type OldKind = 0 | 1 | 2 | 3;
  /** Everything that decides what a plant looks like, except the drawing code */
  /** hue: the main colour of its planet, in degrees */
  export type Made = OldKind | { seed: string; climate: Record<string, string>; rules: Record<string, Rule> | null; hue?: number; hard: number };
  export const Kinds: {
    /** art: how the plant was made, or the number of one of the four old kinds of planet */
    sibling(key: string, art: Made, sibling: number | string): Shape;
    wants(key: string, planet: { light: number }, shape: Shape, range: [number, number]): Values;
    draw(canvas: HTMLCanvasElement, shape: Shape, life: Life, px: number): View;
    /** How bright each kind of planet is, on the scale of the light setting */
    LIGHT: number[];
    /** How hard the plants of each kind of planet are to grow, 1 to 5 */
    HARD: number[];
    /** A plant that met the sides of its case is grown once more without them */
    freed(shape: GrownShape, again: () => GrownShape): GrownShape;
  };

  // ---- for the dashboard (tools/dashboard)
  /** always, never and mostly: only (or anything but) these values. more, less: likelier or rarer than the climate makes them */
  export type Mode = 'always' | 'never' | 'mostly' | 'more' | 'less';
  export interface Rule {
    mode: Mode;
    values: string[];
    /** More rules for the same setting. All of them hold at once */
    also?: Rule[];
  }
  export interface GrownShape extends Shape {
    seed: string;
    /** What it was grown from, with one rule per setting */
    recipe: { rules: Record<string, Rule> } | null;
    gen: Shape['gen'] & { sub: string; type: string; habitat: Record<string, string> };
  }
  /** What a grown plant got, for the examples on the Plants Generator page */
  export interface Looks {
    gen: { P: Record<string, string> };
    lg: Leaf;
    look: ReturnType<typeof StemRender.roll>;
    flower: Flower;
    fplan: { groups?: { group: string }[] };
    uplan?: { f?: Fruit };
    roots: { spec: Record<'relief' | 'marks' | 'trim' | 'tip', string> };
  }
  export const Recipes: {
    SETTINGS: Record<string, { name: string; param?: string; values: Record<string, string> }>;
    /** The rules of one setting that say something */
    all(rule?: Rule): Rule[];
    /** Its "must be" and "must not be" as one rule, or nothing without any */
    join(key: string, rule?: Rule): Rule | undefined;
    /** Several rules for one setting become one, as this seed has it */
    settle(rules: Record<string, Rule>, seed: string): Record<string, Rule>;
    /** weigh: the climate has a say in what the rules leave open. Without a recipe only the climate decides */
    grow(planet: { weigh: true; climate: Record<string, string>; hue?: number }, recipe: { rules: Record<string, Rule> } | null, seed: string): GrownShape;
    once(planet: { weigh: true; climate: Record<string, string>; hue?: number }, recipe: { rules: Record<string, Rule> } | null, seed: string): GrownShape;
  };
  /** What the user made likelier or rarer on the Plants Generator page (content/generator.json). strange: how unlikely plants may be, 0 to 0.6. odds: by trait and value, how many times likelier; what is missing counts 1 */
  export interface Taste {
    strange: number;
    odds: Record<string, Record<string, number>>;
  }
  type Genes = Omit<Shape['gen'], 'P'> & { sub: string; type: string; habitat: Record<string, string>; P: Record<string, string> };
  /** The chance of each coat, turn, shut stem and float for a plant */
  export const Chance: { able(what: string, gen: Genes): boolean; likely(gen: Genes): Record<string, number>; odds(what: string, gen: Genes): (value: string) => number; /** of plants with flowers */ glow(gen: Genes): Record<string, number> };
  export const LeafLean: { of(gen: Genes): { lean: Record<string, number>; flesh: boolean } };
  type Pair = { kind: string; strength: string };
  interface Leaf {
    str: string;
    flesh: boolean;
    /** Its length, as a part of the leaf's */
    stalk: number;
    b: { out?: string; style?: string; tip: string; edge: string; holes: string; fat?: string };
    v: { lay: string; style: string };
    d: { pat: string };
    s: { form: string; ground: string };
    c: Pair;
  }
  type Keyed = (key: string) => number;
  export const LeafShape: { stalkOf(leaf: Leaf): string; keyed(number: number): Keyed; roll(number: number, options: { flesh: boolean; lean: Record<string, number>; size: string }): Leaf };
  export const LeafVeins: { LAYOUTS: Record<string, string>; STYLES: Record<string, string> };
  type StemLook = { skin: string; form: string; edge: string; c: unknown };
  export const StemRender: { FORMS: Record<string, string>; roll(random: Keyed, main: string, leaf: Pair, ground: string): Record<'woody' | 'herbaceous' | 'fleshy', StemLook> & { main: string } };
  export const Rhythm: { roll(plant: { gen: Genes; seed: string }): { twist: string } };
  /** The bare skeleton of a plant */
  export function build(P: Genes['P'], seed: string): object;
  interface Bones {
    seed: string;
    gen: Genes;
    segs: unknown[];
    look: object;
    plan?: unknown;
  }
  interface Flower {
    view?: string;
    hold?: string;
    look: string;
    petal?: string;
    star: string;
    pattern: string;
    side?: { petal?: string };
    c: { strength: string; harmony: string };
  }
  interface Fruit {
    form: string;
    star: string;
    skin: string;
    openKind: string;
    cap: string;
    end: string;
  }
  export const FlowerGen: { RULES: Record<string, string>; STRENGTH: Record<string, string>; HARMONY: Record<string, string>; TURNS: Record<string, { w: number }>; roll(number: number, options: { stemHue: number }): Flower };
  export const FlowerRender: { PATTERNS: Record<string, string>; PETALS: Record<string, unknown> };
  export const FruitGen: { TONES: Record<string, string>; CAPS: Record<string, string>; ENDS: Record<string, string> };
  export const FruitPlan: { noneOdds(gen: Genes): number; sizes(gen: Genes, budget: string): Record<string, number>; fruit(plant: Bones, which: number, flower: Flower): Fruit };
  export const RootGen: Record<'RELIEFS' | 'MARKS' | 'TRIMS' | 'TIPS', Record<string, string>>;
  /** UP_ONE: leaves that become a size larger, and how often */
  export const LeafPlan: { prepare(gen: Genes): Genes; plan(plant: Bones, gen: Genes, leaf: Leaf, options: object): unknown; UP_ONE: Record<string, [string, number]> };
  export const PlantGen: {
    TYPES: string[];
    SF: Record<string, { base: Record<string, number> }>;
    h32(text: string): number;
    tune(taste: Taste): void;
    /** How many times likelier the user made it */
    liked(what: string, value: string): number;
    /** Odds, with the user's say over them */
    say(what: string, odds: Record<string, number>): Record<string, number>;
    generate(seed: string, options: { habitat: Record<string, string> }): Genes;
    typeProbs(habitat: Record<string, string>): number[];
    subformProbs(type: string, habitat: Record<string, string>): [string[], number[]];
    /** Traits that do nothing on this body */
    ignoredParams(P: Genes['P']): Set<string>;
    LV: Record<string, string[]>;
    ORDER: string[];
    TYPE_NAMES: Record<string, string>;
    /** By type: traits a body can borrow from another type */
    CROSS: Record<string, { trait: string; on: string[] }[]>;
    rndOf(seed: string): (key: string) => number;
    habitatProbs(what: string, before: Record<string, string>): number[];
  };
  export const LeafColor: {
    /** Families of hues: the middle in degrees, half the width, how often it comes */
    FAMILIES: Record<string, { at: number; wide: number; w: number }>;
    hex(light: number, strength: number, hue: number): string;
    /** The strongest colour a screen can show */
    most(light: number, hue: number): number;
    /** The family of the hue that a leaf with these random numbers gets */
    rolled(random: Keyed): string;
    /** The family a hue is in */
    family(hue: number): string;
  };
  /** glance: what kind of roots a plant gets, without growing them. w: the chance of each form; hanging: null where the body can't have them */
  export const RootPlan: { describe(shape: Shape): string; glance(plant: Bones): { w: Record<string, number>; spec: Record<'relief' | 'marks' | 'trim' | 'tip', string>; hanging: number | null } };
  /** What the guide has to know to find the right place on a plant. ps: where its stems are, by number */
  export interface GuideView extends View {
    p: Shape & { cx: number };
    SOIL: number;
    ps: Record<'ax' | 'ay' | 'ex' | 'ey', number[]>;
    list: { X: number; Y: number; A: number; k: number; age?: number; front: boolean; shed?: boolean; coat: unknown; map: { reach: number } }[];
    /** Its first small leaves, then those of list */
    all: GuideView['list'];
    fallen: unknown[];
    signs: { S: { still?: boolean; spores: { x: number; y: number; l?: unknown }[]; anchors: { seg: number; up: number }[]; ends: { segs: { i: number }[] }[]; wounds: { x: number; y: number }[]; places: { x: number; y: number }[] } };
  }
  export const Care: { make(): unknown; set(care: unknown, setting: string, value: number, from: number, whole: boolean): void };
  export const FlowerPlan: { GROUPS: Record<string, string>; noneOdds(gen: Genes): number; budgets(gen: Genes): Record<string, number>; flower(plant: Bones, which: number): Flower; roll(plant: Bones, options: object): { groups: { sp: string; group: string }[] }; attach(view: View, plan: unknown, flower: unknown, options: { fruit: unknown }): void };
  export const PlantView: {
    create(canvas: OffscreenCanvas, shape: Shape, plan: unknown, options: Record<string, unknown>): GuideView;
    paint(view: View): void;
    wake(view: View): void;
    /** Lets the cursor brush it, or not */
    feel(view: View): void;
    unfeel(view: View): void;
    hangs(view: View): number;
    awake: Set<View>;
    brush: { C: View | null; path: [number, number][] };
    onframe: ((seconds: number) => void) | null;
  };
  export function pose(shape: Shape, t: number, moving: boolean): GuideView['ps'];

  export const Past: {
    mark(life: Life): Mark;
    picture(canvas: OffscreenCanvas | HTMLCanvasElement, job: import('./pictures.ts').PictureJob | import('./pictures.ts').SoilJob): void;
    /** A plant with its whole life, to look at at any moment, in days. glass: without soil, which then lies behind it (around). black: soil without any grey */
    player(canvas: HTMLCanvasElement, shape: Shape, life: import('./pictures.ts').PlantLife, px: number, glass: boolean, black?: boolean): { v: View; len: number; show(day: number): void };
    /** The soil of one plant, going on to both sides */
    around(canvas: HTMLCanvasElement, soil: { surface: Surface; W: number; H: number; PX: number; wet_: number; black?: boolean }, side: number): void;
  };
  export const LeafRender: {
    SCREENS: { dither: { n: number; t: ArrayLike<number>[] } };
    LEVELS: number;
    ink(colour: string): number;
  };
  export const LeafDeco: { noise(x: number, y: number, seed: number): number };

  /** What all players share, and the simulated players. A server takes its place one day, behind the same functions */
  export const World: {
    open(settings: { seed: number; size: number; t0: number; hard(star: number, planet: number): number; words: { first: string[]; second: string[] }; planets(star: number): number }, log: unknown[]): unknown[];
    to(time: number): void;
    act(time: number, what: 'take' | 'drop', key: string): boolean;
    act(time: number, what: 'vote' | 'propose', key: string, name: string): boolean;
    act(time: number, what: 'tidy', key: string): boolean;
    act(time: number, what: 'grew', key: string, planted: number, quality: number): boolean;
    days(key: string): number;
    starAt(time: number): number;
    leaveAt(star: number): number;
    arriveAt(star: number): number;
    /** The numbers of a star's planets, from 0. None before the ship is there */
    planets(star: number): number[];
    /** How many players travel along */
    aboard(): number;
    /** How many plants a planet has */
    count(star: number, planet: number): number;
    known(star: number, planet: number): string[];
    undiscovered(star: number, planet: number): string[];
    unknown(star: number, planet: number, held: string[]): string | undefined;
    since(key: string): number;
    /** Can its seed be taken? Every discovered plant, also of past stars, but not while the ship travels */
    canTake(key: string): boolean;
    /** Who discovered it, the player first */
    finders(key: string): string[];
    /** Who has grown it, the best first. q: how well, 0 to 1. v: which sibling theirs is */
    growers(key: string): { who: string; q: number; v: number }[];
    name(key: string): string;
    /** The names proposed for it, the leading one first */
    rows(key: string): { name: string; by: string; n: number }[];
    /** What the player votes for, and what they proposed */
    yours(key: string): { vote?: string; own?: string };
    /** All names in use or proposed, and for which plant */
    taken(): Map<string, string>;
    /** When its name is final. Infinity as long as nobody has proposed one */
    lastVote(key: string): number;
  };
}

/** Stars and planets, from ../prototype/planet-style */
declare module 'virtual:heavens' {
  /** A picture that moves: draw() brings it to a moment, in seconds */
  export interface Moving {
    canvas: HTMLCanvasElement;
    /** covered: so many rows at the top of a star stay as they were */
    draw(seconds: number, covered?: number): void;
  }
  type Spec = Record<string, unknown>;
  /** A planet's label, as in content/labels.json. What isn't there is left to chance and to the climate */
  export interface Label {
    name: string;
    /** Its group */
    in: string;
    /** Switched off: new planets don't get it */
    on?: boolean;
    /** Labels it can't share a planet with. Written at one of the two */
    not?: string[];
    /** The levels it allows */
    climate?: Record<string, string[]>;
    /** How the planet looks. Explained in prototype/planet-style/rules.js */
    look?: Look;
    hue?: { of: 'ground' | 'clouds'; at: number; word: string };
  }
  export type Look = Partial<Record<'ground' | 'clouds', string[]> & Record<'cover' | 'ice' | 'plants', [number, number]> & Record<'tint' | 'shade' | 'cold', string> & Record<'deep' | 'wind' | 'air' | 'spin' | 'moons' | 'moon' | 'vivid' | 'tide' | 'bolts' | 'burn', number> & { frost: boolean }>;
  export const Planet: { view(spec: Spec, size: number, fine?: number): Moving };
  export const PlanetRules: {
    propose(planet: { climate: Record<string, string>; labels: string[]; colour?: 'chance' | 'hint' | 'clear'; fixed?: Spec }, seed: number, count: number): { spec: Spec; signs: { from: string; text: string }[] }[];
    /** The hue of what covers most of it, in degrees */
    mainHue(spec: Spec): number;
    /** All labels there are now */
    readonly LABELS: Record<string, Label>;
    /** Works with other labels from now on. It asks for them each time */
    use(labels: () => Record<string, Label>): void;
    /** Kinds of ground and clouds that a label can ask for */
    GROUNDS: Record<string, string>;
    CLOUDS: Record<string, string>;
    /** The headings the labels are sorted under */
    GROUPS: Record<string, string>;
    CLIMATE: Record<string, { name: string; values: string[] }>;
    /** Which values of temp, water, hum or light the labels leave */
    limits(labels: string[], what: string): string[];
    /** The label that can't go together with this one */
    clash(labels: string[], label: string): string | null;
  };
  export const Star: { SURFACES: Record<string, string>; BORDERS: Record<string, string>; HUES: Record<string, string>; REACH: Record<string, string>; random(seed: number): Spec; view(spec: Spec, width: number, height: number, x: number, y: number, radius: number, most?: number): Moving };
}

/** content/recipes.json and names.json, as they were when the page was loaded (scripts/content-plugin.ts) */
declare module 'virtual:content' {
  const content: import('../game/making.ts').Content;
  export default content;
  export const names: import('../game/naming.ts').Names;
  export const stars: import('../game/making.ts').StarRules;
  export const numbers: import('../game/numbers.ts').Numbers;
  export const texts: Record<import('../texts.ts').TextName, Pick<import('../texts.ts').Text, 'text' | 'one'>>;
  export const coming: import('../game/stars.ts').Coming;
}
