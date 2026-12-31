// The second slow test: the whole game with other rules for care, made by 'npm run build:slow' and seen with 'npm run dev:slow'. The game itself is not changed by anything in here.
// The rules (agreed by the user, 2026-12-31; docs/game_experience.md, "The second slow test") are to be judged in the test before they go into the game:
//   1. a plant shows only its worst one or two problems. The next one comes once one of them is solved
//   2. signs come and go within a day
//   3. every shoot is out of the soil on the first day, whatever its type and care
//   4. plants need 3 to 5 days, and mistakes slow them down half as much
import type { Plugin } from 'vite';
import type { Numbers } from '../src/game/numbers.ts';

export const isSlow = (mode: string) => mode === 'slow';
export const slowNumbers = (numbers: Numbers): Numbers => ({ ...numbers, growing: { fewest: 3, most: 5 } });

/** The page says which of the two it is */
export const slowPage = (): Plugin => ({ name: 'cosmic-garden-slow-page', transformIndexHtml: (html) => html.replace('<title>Cosmic Garden</title>', '<title>Cosmic Garden, slow test</title>').replace('Cosmic Garden, the prototype of', 'Cosmic Garden, slow test: a version for testing, in real time, of') });

/** HOURS: how long a sign takes at most, to come fully or to go. PLACES: how many problems show. FREE: a solved one makes room for the next when it has faded this far. MUCH: only one that is this much worse pushes another aside */
const TROUBLE = `const HOURS = [24, 20], PLACES = 2, FREE = 0.35, MUCH = 0.35;
  function trouble(c, p, h) {
    const q = c.plant, S = q.signs ??= {}, goals = {}, sides = {}; for (const k in SIGNS) { const x = Care.harm(k, off(k, c.air[k], p.wants[k], p.gen.tol[k]), p.gen.tol[k]), a = Math.abs(x);
      SIGNS[k].forEach((id, i) => { const E = EDGE, wrong = i ? x > 0 : x < 0; goals[id] = !wrong ? 0 : a <= AT ? E * a / AT : E + (1 - E) * (a - AT) / (1 - AT); sides[id] = [SIGNS[k][1 - i], !!x && !wrong]; }); }
    const F = q.shown = (q.shown || []).filter(id => goals[id] > 0 || S[id] > FREE), rest = Object.keys(goals).filter(id => goals[id] > 0 && !F.includes(id)).sort((a, b) => goals[b] - goals[a]);
    while (rest.length && F.length < PLACES) F.push(rest.shift());
    if (rest.length) { const least = F.reduce((a, b) => goals[b] < goals[a] ? b : a); if (goals[least] > 0 && goals[rest[0]] > goals[least] + MUCH) F[F.indexOf(least)] = rest[0]; }
    for (const id in goals) { const goal = F.includes(id) ? goals[id] : 0, now = S[id] || 0, [other, opposite] = sides[id], [come, go] = PACE[id].map((x, i) => Math.min(x, HOURS[i])); S[id] = goal > now ? (S[other] || 0) > 0 ? now : Math.min(goal, now + h / come) : Math.max(goal, now - h * (opposite ? 4 : 1) / go); }
    S.parched = Math.max(S.dry, (S.parched || 0) - h / HOURS[1]);
  }
  // How far a plant has grown when its shoot can be seen above the soil. Always the same for the same plant
  const SOON = 14, SEEN = 8;      // hours until then at most; dots that have to be seen
  function shoot(p) {
    const v = PlantView.create(document.createElement('canvas'), p, p.plan, { rows: CH, px: 1, t: 0 }), top = Math.round(GROUND - 3) * v.W, at = t => { const px = new Uint32Array(v.W * v.H); v.t = t; v.ps = pose(v.p, t, false); PlantView.compose(v, px); return px; }, bare = at(0);
    let lo = 0, hi = 1; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2, px = at(m); let n = 0; for (let o = 0; o < top; o++) if (px[o] !== bare[o]) n++; if (n >= SEEN) hi = m; else lo = m; } PlantView.awake.delete(v); return hi;
  }
  // Until then it lives on what was in its seed: care doesn't slow it. Afterwards it takes the rest of its days for the rest
  function further(q, p, days, pace) {
    const all = p.days.grow, soon = SOON / 24 * SPEED, up = p.shoot; if (up === undefined || up * all <= soon) return q.t + days * (q.t < (up || 0) ? 1 : pace) / all;
    return q.t < up ? Math.min(up, q.t + days * up / soon) : q.t + days * pace * (1 - up) / (all - soon);
  }`;

/** Changes to the rules in prototype/shared, by file: from where, to where (nothing: only that), and what takes its place */
export const SLOW_RULES: Record<string, { from: string; to: string; put: string }[]> = {
  'shared/case.js': [
    { from: '  function trouble(c, p, h) {', to: '(S.parched || 0) - h / PARCHED);\n  }', put: '  ' + TROUBLE },
    { from: 'if (q.t < 1) q.t = Math.min(1, q.t + go / p.days.grow);', to: '', put: 'if (q.t < 1) q.t = Math.min(1, further(q, p, days, Life.pace(q.life, sum)));' },
    { from: 'return { week,', to: '', put: 'return { shoot, week,' },
  ],
  // The plants of the test stay as they were when it began: none of them glows by chance
  'shared/chance.js': [{ from: "{ 'deep shade': 1 / 25, partial: 1 / 150, bright: 1 / 2000, blazing: 0 }", to: '', put: '{}' }],
  'shared/life.js': [{ from: '(1 - 0.5 * Math.min(1, sum / LIMIT))', to: '', put: '(1 - 0.25 * Math.min(1, sum / LIMIT))' }],
  'shared/plant-view.js': [{ from: 'Object.assign(api, { make, create, paint,', to: '', put: 'Object.assign(api, { make, create, paint, compose,' }],
};

/** The file with the rules of the test. Stops if one of them can't find its place */
export function slowRules(file: string, code: string): string {
  let text = code.replaceAll('\r\n', '\n');
  for (const { from, to, put } of SLOW_RULES[file] ?? []) {
    const start = text.indexOf(from);
    const end = to ? text.indexOf(to, start) + to.length : start + from.length;
    if (start < 0 || text.indexOf(from, start + 1) >= 0 || end < start + from.length) throw new Error(`A rule of the slow test has lost its place in ${file}: ${from}`);
    text = text.slice(0, start) + put + text.slice(end);
  }
  return text;
}
