// Makes sure the design stays one system: components and pages may only use the names from design/tokens.css.
//   npm run check:design
// It reports: colours, pixel sizes, fonts and times written by hand; names that don't exist; names nobody uses; components missing in the gallery.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const read = (file) => readFileSync(file, 'utf8');
const files = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.svelte')).map((f) => join(SRC, f));
const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

const tokens = withoutComments(read(join(SRC, 'design/tokens.css')));
const base = withoutComments(read(join(SRC, 'design/base.css')));
const known = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
const problems = [];
let used = tokens + base + read(join(SRC, 'design/motion.ts'));
// Code asks for them as size('top-bar') and colour('dusk')
const code = readdirSync(SRC, { recursive: true }).filter((f) => /\.(ts|svelte)$/.test(f)).map((f) => read(join(SRC, f))).join('\n');
for (const [, inside] of code.matchAll(/\b(?:size|colour)\(([^)]*)\)/g)) for (const [, name] of inside.matchAll(/'([\w-]+)'/g)) {
  if (!known.has(`--${name}`)) problems.push(`unknown name in code: ${name}`);
  used += `var(--${name})`;
}

const RULES = [
  [/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/i, 'a colour written by hand'],
  [/(?<![\w-])\d*\.?\d+(?:px|rem|em)\b/, 'a size written by hand'],
  [/(?<![\w-])\d*\.?\d+m?s\b/, 'a time written by hand'],
  [/font-(?:size|family|weight)\s*:/, 'a font set by hand (use font: var(--text-…))'],
];

for (const file of files) {
  const text = read(file);
  used += text;
  const name = relative(SRC, file).replaceAll('\\', '/');
  const own = new Set([...text.matchAll(/(--[\w-]+)\s*[:=]/g)].map((m) => m[1]));
  // Keep the line numbers of the file
  const start = text.indexOf('<style>');
  const css = start < 0 ? '' : text.slice(0, start).replace(/[^\n]/g, '') + withoutComments(text.slice(start));
  css.split('\n').forEach((line, i) => {
    for (const [rule, what] of RULES) if (rule.test(line)) problems.push(`${name}:${i + 1}  ${what}: ${line.trim()}`);
  });
  for (const [, token] of text.matchAll(/var\((--[\w-]+)\)/g)) if (!known.has(token) && !own.has(token)) problems.push(`${name}  unknown name: ${token}`);
}

// Already in the design, first used by the laboratory. Remove a name from here once something uses it
const LATER = [];

// In the gallery, sizes are put together: var(--text-{size})
const families = [...used.matchAll(/var\((--[\w-]*)\{/g)].map((m) => m[1]).filter((f) => f.length > 2);
for (const token of known) if (!used.includes(`var(${token})`) && !families.some((f) => token.startsWith(f)) && !token.startsWith('--time-') && !token.startsWith('--layer-') && !token.startsWith('--pace-') && !LATER.includes(token)) problems.push(`tokens.css  nobody uses ${token}`);

const everything = files.map(read).join('\n');
const HELPERS = ['Shadow'];
const gallery = read(join(SRC, 'gallery/Gallery.svelte'));
for (const file of readdirSync(join(SRC, 'components'))) {
  const name = file.replace('.svelte', '');
  if (!everything.includes(`/${file}`)) problems.push(`components/${file}  nobody uses it`);
  if (!HELPERS.includes(name) && !gallery.includes(`/${file}`) && !readdirSync(join(SRC, 'components')).some((other) => gallery.includes(`/${other}`) && read(join(SRC, 'components', other)).includes(`./${file}`))) problems.push(`components/${file}  is missing in the gallery`);
}

console.log(problems.length ? problems.join('\n') : `The design holds together: ${known.size} names, ${files.length} components and pages.`);
process.exitCode = problems.length ? 1 : 0;
