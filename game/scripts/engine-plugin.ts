// The code that draws and grows the plants still lives in ../prototype, because the slow test runs on it.
// It is made of plain scripts that see each other's names. This plugin joins them, in order, into modules that the game can import:
// 'virtual:engine' for the plants and the world, 'virtual:heavens' for stars and planets.
// Nothing in ../prototype is changed. Once the slow test is over, these files can move in here and become modules of their own.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const PROTOTYPE = fileURLToPath(new URL('../../prototype/', import.meta.url));

// The order matters: each file only uses names from the ones before it (as in prototype/wireframe/index.html)
const shared = 'stem-engine plant-gen leaf-render leaf-color leaf-deco leaf-shade leaf-move leaf-vary leaf-veins leaf-shape stem-render leaf-lean leaf-plan root-gen root-render root-plan ground leaf-grow rhythm care life plant-view signs flower-render flower-gen flower-habitat flower-move flower-plan fruit-render fruit-gen fruit-habitat fruit-move fruit-plan case grade';
const FILES = [...shared.split(' ').map((name) => `shared/${name}.js`), 'planets/recipes.js', 'wireframe/kinds.js', 'wireframe/past.js', 'wireframe/words.js', 'wireframe/world.js'];

// What the game may use. Everything else stays hidden inside
const NAMES = ['Kinds', 'Past', 'PlantView', 'Case', 'Grade', 'Life', 'Signs', 'Care', 'FlowerPlan', 'Ground', 'LeafRender', 'LeafDeco', 'World', 'Words', 'pose', 'CW', 'CH', 'GROUND'];

const MODULES: Record<string, { files: string[]; names: string[] }> = {
  'virtual:engine': { files: FILES, names: NAMES },
  'virtual:heavens': { files: ['planet', 'star', 'rules'].map((name) => `planet-style/${name}.js`), names: ['Planet', 'Star', 'PlanetRules'] },
};

/** The scripts can also run in Node, one by one, for their tests. Those parts only get in the way here */
const withoutNode = (code: string) =>
  code.replace(/if \(typeof module !== 'undefined'(?: && module\.exports)?\) module\.exports = \w+;/g, '').replace(/\brequire\('[^']+'\)/g, 'undefined');

export function engine(): Plugin {
  return {
    name: 'cosmic-garden-engine',
    resolveId: (id) => (id in MODULES ? '\0' + id : undefined),
    load(id) {
      const module = id.startsWith('\0') && MODULES[id.slice(1)];
      if (!module) return;
      const parts = module.files.map((file) => {
        this.addWatchFile(PROTOTYPE + file);
        return `// ---- ${file}\n${withoutNode(readFileSync(PROTOTYPE + file, 'utf8'))}`;
      });
      // In a worker there is no page. All the drawing code wants from one is a canvas
      const page = `if (typeof document === 'undefined') globalThis.document = { createElement: () => new OffscreenCanvas(1, 1) };`;
      return `${page}\n${parts.join('\n')}\nexport { ${module.names.join(', ')} };`;
    },
  };
}
