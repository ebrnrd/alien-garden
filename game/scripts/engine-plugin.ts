// The code that draws and grows the plants still lives in ../prototype, because the slow test runs on it.
// It is made of plain scripts that see each other's names. This plugin joins them, in order, into modules that the game can import:
// 'virtual:engine' for the plants and the world, 'virtual:heavens' for stars and planets.
// Plants get free room on both sides here (ROOM), so their branches aren't cut short at the walls of a case that is wider than its picture.
// The planets get the labels of content/labels.json instead of the prototype's own.
// The numbers of content/numbers.json take the place of those in the scripts (numbered).
// What the user made likelier or rarer (content/generator.json) is given to the generator at the end. Not in the slow test: its plants stay as they are.
// Nothing else in ../prototype is changed. Once the slow test is over, these files can move in here and become modules of their own.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type { Numbers } from '../src/game/numbers.ts';
import { pathOf } from './content-plugin.ts';
import { slowNumbers, slowRules } from './slow-test.ts';

/** In plant pixels, on each side of the 160 of a case. The slow test has none */
const ROOM = 40;
const PROTOTYPE = fileURLToPath(new URL('../../prototype/', import.meta.url));

// The order matters: each file only uses names from the ones before it (as in prototype/wireframe/index.html)
const shared = 'stem-engine plant-gen leaf-render leaf-color leaf-deco leaf-shade leaf-move leaf-vary leaf-veins leaf-shape stem-render leaf-lean leaf-plan root-gen root-render root-plan ground leaf-grow rhythm care life coat plant-view signs flower-render flower-gen flower-habitat flower-move glow flower-plan fruit-render fruit-gen fruit-habitat fruit-move fruit-plan shut turned floats chance case grade';
const FILES = [...shared.split(' ').map((name) => `shared/${name}.js`), 'planets/recipes.js', 'wireframe/kinds.js', 'wireframe/past.js', 'wireframe/words.js', 'wireframe/world.js'];

// What the game may use. Everything else stays hidden inside
const NAMES = ['Kinds', 'Past', 'PlantView', 'Case', 'Grade', 'Life', 'Signs', 'Care', 'FlowerPlan', 'Ground', 'LeafRender', 'LeafDeco', 'World', 'pose', 'CW', 'CH', 'GROUND', 'Recipes', 'PLANT_GEN as PlantGen', 'RootPlan', 'LeafColor', 'LeafLean', 'LeafShape', 'LeafPlan', 'Chance', 'LeafVeins', 'StemRender', 'Rhythm', 'RootGen', 'FlowerGen', 'FlowerRender', 'FruitGen', 'FruitPlan', 'build'];

const MODULES: Record<string, { files: string[]; names: string[] }> = {
  'virtual:engine': { files: FILES, names: NAMES },
  'virtual:heavens': { files: ['planet', 'star', 'rules'].map((name) => `planet-style/${name}.js`), names: ['Planet', 'Star', 'PlanetRules'] },
};

/** Per script: what is there, and what takes its place */
function numbered({ trouble, growing, difficulty, tolerance, grades }: Numbers): Record<string, [string, string][]> {
  const { narrow, medium, wide, perfect } = tolerance;
  return {
    'shared/plant-gen.js': [['const PICKINESS = { 1: [0, 3], 2: [0, 2], 3: [1, 1], 4: [2, 0], 5: [3, 0] }, OTHER = 0.2;', `const PICKINESS = ${JSON.stringify(difficulty.levels)}, OTHER = ${difficulty.other};`]],
    'shared/care.js': [['T = { narrow: 0.6, medium: 1.2, wide: 2 }', `T = ${JSON.stringify({ narrow, medium, wide })}`]],
    'shared/life.js': [['const LIMIT = 2.5,', `const LIMIT = ${trouble.limit},`]],
    'shared/case.js': [['FADE = 3,', `FADE = ${trouble.slow},`], ['COMFORT = 0.4,', `COMFORT = ${perfect},`]],
    'shared/grade.js': [["LETTERS = [['S', 0.97], ['A', 0.84], ['B', 0.7], ['C', 0.5], ['D', 0]]", `LETTERS = ${JSON.stringify([...Object.entries(grades), ['D', 0]])}`]],
    // The numbers of the ship are saved with each game (game.world), so its past stays as it was. Games from before have none
    'wireframe/world.js': [
      ['STAY = 14 * DAY, ', ''],
      ['const arriveAt = n => o.t0 + (n - 1) * (STAY + HOUR), leaveAt = n => arriveAt(n) + STAY;', 'const stay = () => (o.stay || 14) * DAY, way = () => (o.travel || 1) * HOUR, arriveAt = n => o.t0 + (n - 1) * (stay() + way()), leaveAt = n => arriveAt(n) + stay();'],
      ['(t - o.t0) / (STAY + HOUR)', '(t - o.t0) / (stay() + way())'],
      ['r.voting + 4 * DAY', 'r.voting + (o.vote || 4) * DAY'],
      ['return 3 + Math.floor(rnd(n * 6151 + p * 769 + i * 97 + 11)() * 5);', `return ${growing.fewest} + Math.floor(rnd(n * 6151 + p * 769 + i * 97 + 11)() * ${growing.most - growing.fewest + 1});`],
    ],
  };
}

/** The scripts can also run in Node, one by one, for their tests. Those parts only get in the way here */
const withoutNode = (code: string) =>
  code.replace(/if \(typeof module !== 'undefined'(?: && module\.exports)?\) module\.exports = \w+;/g, '').replace(/\brequire\('[^']+'\)/g, 'undefined');

/** slow: with the rules of the second slow test (slow-test.ts) */
export function engine(slow = false): Plugin {
  return {
    name: 'cosmic-garden-engine',
    resolveId: (id) => (id in MODULES ? '\0' + id : undefined),
    load(id) {
      const module = id.startsWith('\0') && MODULES[id.slice(1)];
      if (!module) return;
      const all = JSON.parse(readFileSync(pathOf('numbers'), 'utf8')) as Numbers;
      const numbers = numbered(slow ? slowNumbers(all) : all);
      const parts = module.files.map((file) => {
        this.addWatchFile(PROTOTYPE + file);
        let code = withoutNode(readFileSync(PROTOTYPE + file, 'utf8'));
        for (const [from, to] of numbers[file] ?? []) {
          if (code.split(from).length !== 2) this.error(`A number has moved in ${file}: ${from}`);
          code = code.replace(from, () => to);
        }
        if (slow) code = slowRules(file, code);
        if (file === 'shared/stem-engine.js' && !code.includes('const CW = 160,')) this.error('The width of a case has moved: give plants their room some other way');
        return `// ---- ${file}\n${code.replace('const CW = 160,', `const CW = ${160 + 2 * ROOM},`)}`;
      });
      // In a worker there is no page. All the drawing code wants from one is a canvas
      const page = `if (typeof document === 'undefined') globalThis.document = { createElement: () => new OffscreenCanvas(1, 1) };`;
      // plant-gen.js puts itself on the page instead of in a name of its own
      const generator = id.endsWith('virtual:engine') ? `const PLANT_GEN = globalThis.PlantGen;${slow ? '' : `\nPLANT_GEN.tune(${JSON.stringify(JSON.parse(readFileSync(pathOf('generator'), 'utf8')))});`}` : '';
      const labels = id.endsWith('virtual:heavens') ? `const LABELS_NOW = ${JSON.stringify(JSON.parse(readFileSync(pathOf('labels'), 'utf8')))};\nPlanetRules.use(() => LABELS_NOW);` : '';
      return `${page}\n${parts.join('\n')}\n${generator}\n${labels}\nexport { ${module.names.join(', ')} };`;
    },
  };
}
