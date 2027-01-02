// Lets the dashboard (tools/dashboard) read and write the files in content/. Only while the game is being developed: nothing of this is in the finished files.
//   GET  /content/recipes.json   the file. The header 'etag' says which version it is
//   PUT  /content/recipes.json   replaces it, if 'if-match' still names the version that is there. Otherwise 412: something else changed it meanwhile
// The game itself imports the recipes, names, rules for stars, choices for single ones, numbers and texts as 'virtual:content'. The labels are part of 'virtual:heavens' and the numbers of 'virtual:engine' too (engine-plugin.ts), in the finished files too. What was changed in the plant generator is only part of 'virtual:engine'.
// Saving them doesn't reload its page; the next time it is loaded it has them.
// Nothing but the files named here can be written, and only by a page of this server.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type { Text } from '../src/texts.ts';
import { slowNumbers } from './slow-test.ts';

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const GROUPS = ['ship', 'seeds', 'plants', 'growing', 'trouble', 'difficulty', 'tolerance', 'grades'];
/** Each file: the modules it is part of, and what it has to look like at least */
const FILES = {
  recipes: { modules: ['\0virtual:content'], isRight: (x: unknown) => isObject(x) && Array.isArray(x.recipes) },
  labels: { modules: ['\0virtual:heavens'], isRight: (x: unknown) => isObject(x) && Object.values(x).every((l) => isObject(l) && typeof l.name === 'string' && typeof l.in === 'string') },
  stars: { modules: ['\0virtual:content'], isRight: (x: unknown) => isObject(x) && typeof x.seed === 'number' && isObject(x.planets) && Array.isArray(x.kinds) && x.kinds.length > 0 && Object.values(x.planets).every((n) => typeof n === 'number' && n >= 0) },
  coming: { modules: ['\0virtual:content'], isRight: (x: unknown) => isObject(x) && Object.values(x).every(isObject) },
  numbers: { modules: ['\0virtual:content', '\0virtual:engine'], isRight: (x: unknown) => isObject(x) && GROUPS.every((group) => isObject(x[group])) },
  generator: { modules: ['\0virtual:engine'], isRight: (x: unknown) => isObject(x) && typeof x.strange === 'number' && isObject(x.odds) && Object.values(x.odds).every((o) => isObject(o) && Object.values(o).every((n) => typeof n === 'number' && n >= 0)) },
  texts: { modules: ['\0virtual:content'], isRight: (x: unknown) => isObject(x) && Object.keys(x).length > 0 && Object.values(x).every((t) => isObject(t) && typeof t.text === 'string' && typeof t.where === 'string') },
  // Drafts for the dashboard only. The game doesn't know them
  signs: { modules: [], isRight: (x: unknown) => isObject(x) && Array.isArray(x.drafts) && x.drafts.every((d) => isObject(d) && typeof d.name === 'string' && Array.isArray(d.signs)) },
  names: { modules: ['\0virtual:content'], isRight: (x: unknown) => isObject(x) && [x.first, x.second].every((words) => Array.isArray(words) && words.length) && Array.isArray(x.stars) },
};
type Name = keyof typeof FILES;
const NAMES = Object.keys(FILES) as Name[];
export const pathOf = (name: Name) => fileURLToPath(new URL(`../../content/${name}.json`, import.meta.url));
const LARGEST = 5_000_000;
// The same text counts as the same version, whatever git does to the ends of its lines
const versionOf = (text: string) => createHash('sha1').update(text.replaceAll('\r\n', '\n')).digest('hex');

async function bodyOf(request: IncomingMessage) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > LARGEST) throw new Error('too large');
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

const MODULE = '\0virtual:content';
const read = (name: Name) => JSON.stringify(JSON.parse(readFileSync(pathOf(name), 'utf8')));
/** Without the notes for their author */
const words = () => JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(readFileSync(pathOf('texts'), 'utf8')) as Record<string, Text>).map(([name, { text, one }]) => [name, { text, one }])));
/** slow: with the numbers of the second slow test (slow-test.ts) */
export function recipes(slow = false): Plugin {
  const numbers = () => (slow ? JSON.stringify(slowNumbers(JSON.parse(read('numbers')))) : read('numbers'));
  return {
    name: 'cosmic-garden-recipes',
    resolveId: (id) => (id === 'virtual:content' ? MODULE : undefined),
    load: (id) => (id === MODULE ? `export default ${read('recipes')};\nexport const names = ${read('names')};\nexport const stars = ${read('stars')};\nexport const coming = ${read('coming')};\nexport const numbers = ${numbers()};\nexport const texts = ${words()};` : undefined),
    configureServer(server) {
      server.watcher.add(NAMES.map(pathOf));
      server.watcher.on('change', (file) => {
        const name = NAMES.find((n) => file.replaceAll('\\', '/').endsWith(`content/${n}.json`));
        for (const id of name ? FILES[name].modules : []) {
          const module = server.moduleGraph.getModuleById(id);
          if (module) server.moduleGraph.invalidateModule(module);
        }
      });
    },
  };
}
export function content(): Plugin {
  let last: Promise<unknown> = Promise.resolve(); // one at a time
  return {
    name: 'cosmic-garden-content',
    apply: 'serve',
    configureServer(server) {
      for (const name of NAMES) server.middlewares.use(`/content/${name}.json`, (request, response) => {
        const FILE = pathOf(name);
        const answer = (status: number, text = '', version = '') => {
          response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(version && { etag: version }) }).end(text);
        };
        const work = async () => {
          const now = await readFile(FILE, 'utf8');
          if (request.method === 'GET') return answer(200, now, versionOf(now));
          if (request.method !== 'PUT') return answer(405);
          const { origin, host } = request.headers;
          if (!origin || new URL(origin).host !== host) return answer(403);
          const text = await bodyOf(request);
          if (request.headers['if-match'] !== versionOf(now)) return answer(412);
          if (!FILES[name].isRight(JSON.parse(text))) return answer(400);
          // First beside it, then in its place: the file is never half written
          await writeFile(FILE + '.new', text);
          await rename(FILE + '.new', FILE);
          answer(200, '', versionOf(text));
        };
        last = last.then(work).catch((problem: unknown) => {
          server.config.logger.error(`${name}.json: ${String(problem)}`);
          answer(500);
        });
      });
    },
  };
}
