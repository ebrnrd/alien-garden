// Rhythm: when a plant grows. Each kind of part has its own clock: the plant's growth t (0..1) goes in, the part's own time comes out.
// All clocks start at 0, end at 1 and never run back, so a rhythm changes the way a plant grows, never the grown plant.
//   roll(p, fixed): the plant's rhythm from its type and season, and now and then an alien twist → p.beat. fixed: { type, twist } chosen by hand
//   at(p, part, t): that part's time. Parts: stem, thick (how stems get thicker), leaf, flower. The roots follow the stems by themselves (RootPlan)
//   open(p, l, x, t): how far a leaf is in its own life, for twists that open leaves together
// Leaves and flowers are never ahead of the stem that carries them.
'use strict';
const Rhythm = (() => {
  const N = 200, PI = Math.PI, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  // n pushes with a pause after each: rest: how much of the time it pauses, hard: how completely
  const bursts = (t, n, rest, hard) => { const c = t * n, i = Math.min(n - 1, Math.floor(c)), f = c - i; return (i + mix(f, ease(f / (1 - rest)), hard)) / n; };
  const waves = (t, n, d) => t - d * Math.sin(2 * PI * n * t) / (2 * PI * n);      // soft pushes; d below 0: the other way round
  const late = (f, by) => t => f(Math.max(0, t * (1 + by) - by));

  // R: the plant's own numbers; calm: 0 grows all year .. 1 long rests
  const TYPES = {
    woody: ['Bursts and rests', (R, calm) => { const n = 3 + Math.floor(R('n') * 3), stem = t => bursts(t, n, mix(0.3, 0.5, calm), mix(0.7, 0.95, calm)); return { stem, thick: t => mix(t, stem(t), 0.25), leaf: late(stem, 0.05), flower: t => mix(stem(t), t, 0.5) }; }],
    herb: ['Quick and even', (R, calm) => { const n = 6 + Math.floor(R('n') * 4), stem = t => mix(waves(t, n, 0.2 + 0.3 * calm), ease(t), 0.3); return { stem, thick: stem, leaf: late(stem, 0.01), flower: stem }; }],
    climber: ['Races up, then fills out', (R, calm) => { const p = 1.6 + 0.5 * R('p'), stem = t => 1 - Math.pow(1 - t, p); return { stem, thick: t => Math.pow(t, 1.4), leaf: t => mix(stem(t), Math.pow(t, 1.4), 0.75), flower: t => mix(stem(t), t, 0.7) }; }],
    geophyte: ['Waits, then shoots up', (R, calm) => { const w = 0.18 + 0.1 * R('w') + 0.06 * calm, p = 1.4 + 0.3 * R('p'), stem = t => { const v = clamp((t - w) / (1 - w)); return 0.065 * ease(t / w) + 0.935 * mix(ease(v), 1 - Math.pow(1 - v, p), 0.6); }; return { stem, thick: stem, leaf: late(stem, 0.02), flower: t => mix(stem(t), t, 0.6) }; }],
    succulent: ['Slow, in gulps', (R, calm) => { const n = 3 + Math.floor(R('n') * 2), slow = t => Math.pow(t, 1.15), d = 0.5 + 0.3 * calm; return { stem: t => waves(slow(t), n, d), thick: t => waves(slow(t), n, -d), leaf: late(t => waves(slow(t), n, d), 0.02), flower: t => waves(slow(t), n, d) }; }],      // it lengthens and swells by turns
    even: ['Even, without a rhythm', () => ({ stem: t => t, thick: t => t, leaf: t => t, flower: t => t })],
  };
  // The twists: about one plant in twelve has one. [name, weight, what it does to the clocks]
  const TWISTS = {
    breath: ['Breathes', 1, (c, R) => { const n = 6 + Math.floor(R('bn') * 3), stem = t => waves(t, n, 0.85); return { ...c, stem, thick: t => t, leaf: late(stem, 0.02), flower: stem, breath: n }; }],      // it swells and sinks as it grows, and its leaves with it
    together: ['Opens all its leaves at once', 1, c => { const stem = t => soft(c, t / 0.76); return { ...c, stem, leaf: late(stem, 0.02), flower: t => Math.min(stem(t), t), opens: () => [0.74, 0.2] }; }],
    wave: ['Opens its leaves in a wave, from the top down', 1, c => { const stem = t => soft(c, t / 0.7); return { ...c, stem, leaf: late(stem, 0.02), flower: t => Math.min(stem(t), t), opens: down => [0.58 + 0.22 * down, 0.2] }; }],
    bare: ['Flowers first, leaves after', 1, c => { const stem = t => soft(c, t / 0.58); return { ...c, stem, leaf: t => ease((t - 0.52) / 0.48) * 0.35 + clamp((t - 0.52) / 0.48) * 0.65, flower: t => t / 0.74, bare: true }; }],
  };
  const soft = (c, u) => u >= 1 ? 1 : mix(u, c.stem(Math.max(0, u)), 0.4);      // hurried stems: only a trace of the type's own rhythm
  const HOW_OFTEN = 0.08;

  function roll(p, fixed = {}) {
    const g = p.gen, id = h32((g.P.gseed ?? p.seed) + ':beat'), R = LeafShape.keyed(id % 1e6), h = g.habitat || {}, type = fixed.type || (TYPES[g.type] ? g.type : 'herb');
    const calm = clamp((h.season && h.season !== 'none' ? 0.6 : 0.1) + 0.4 * R('calm')), w = Object.fromEntries(Object.entries(TWISTS).map(([k, x]) => [k, x[1]]));
    // a reason to be strange: a hard season makes plants open or flower at one stroke, water makes them breathe, shade sends a wave down from the light
    if (h.season === 'dry rest') w.together *= 2.5; if (h.season === 'cold rest') w.bare *= 2.5; if (g.type === 'succulent' || h.water === 'waterlogged') w.breath *= 2.5; if (h.light === 'deep shade' || h.niche === 'perched') w.wave *= 2.5;
    let twist = fixed.twist || (R('tw') < PlantGen.chance('beat', HOW_OFTEN, w) ? Object.keys(w)[0] : 'none'); if (!fixed.twist && twist !== 'none') { const u = PlantGen.say('beat', w); let r = R('which') * Object.values(u).reduce((a, b) => a + b, 0); for (const [k, x] of Object.entries(u)) { twist = k; if ((r -= x) < 0) break; } }
    let c = TYPES[type][1](R, calm); if (TWISTS[twist]) c = TWISTS[twist][2](c, R);
    const table = f => { const a = new Float64Array(N + 1); for (let i = 1; i <= N; i++) a[i] = Math.max(a[i - 1], clamp(f(i / N))); a[N] = 1; return a; }, B = { type, twist, breath: c.breath || 0, opens: c.opens || null, bare: !!c.bare, stem: table(c.stem), thick: table(c.thick), leaf: table(c.leaf), flower: table(c.flower) };
    for (let i = 0; i < N; i++) { B.leaf[i] = Math.min(B.leaf[i], B.stem[i]); B.flower[i] = Math.min(B.flower[i], B.stem[i]); } return B;
  }
  function at(p, part, t) { const B = p.beat; if (!B || t <= 0) return t; if (t >= 1) return 1; const a = B[part], k = t * N, i = Math.floor(k); return mix(a[i], a[i + 1], k - i); }

  // a leaf that waits for the others stays a small bud until it is time. down: 0 at the top of the plant .. 1 at its foot
  const BUD = 0.22;
  function open(p, down, x, t) { const B = p.beat; if (!B || !B.opens || x <= 0) return x; const [a, d] = B.opens(down), k = clamp((t - a) / d); return mix(Math.min(x, BUD), 1, k); }
  // a plant that breathes: -1 .. 1, still at the start and when it is grown
  const breath = (p, t) => p.beat && p.beat.breath && t > 0 && t < 1 ? -Math.cos(2 * PI * p.beat.breath * t) * ease(t * 6) * ease((1 - t) * 7) : 0;

  const names = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[0]]));
  const describe = (p, flowers = true) => { const B = p.beat; return TYPES[B.type][0].toLowerCase() + (B.twist !== 'none' ? `; twist: <b>${B.twist === 'bare' && !flowers ? 'stands bare, leaves come last' : TWISTS[B.twist][0].toLowerCase()}</b>` : ''); };
  return { TYPES: names(TYPES), TWISTS: names(TWISTS), roll, at, open, breath, describe };
})();
if (typeof module !== 'undefined') module.exports = Rhythm;
