// Leaf shapes: what a leaf's silhouette is, with no stored shapes. A leaf = a structure (how it divides) made of blades.
//   structure: one blade, or leaflets in a layout (feather, fan, wheel, chain, fork…), joined by thin stalks
//   blade:     outline × base × tip × edge × cuts × holes × curve, all continuous values, so every plant gets its own
// roll() picks a plant's leaf from a seed. build() turns it into maps at a given length, which LeafRender.bake() paints.
'use strict';
const LeafShape = (() => {
  const Deco = typeof LeafDeco !== 'undefined' ? LeafDeco : require('./leaf-deco.js'), Render = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js');
  const Shade = typeof LeafShade !== 'undefined' ? LeafShade : require('./leaf-shade.js');
  const Color = typeof LeafColor !== 'undefined' ? LeafColor : require('./leaf-color.js');
  const Move = typeof LeafMove !== 'undefined' ? LeafMove : require('./leaf-move.js');
  const Vary = typeof LeafVary !== 'undefined' ? LeafVary : require('./leaf-vary.js');
  const Veins = typeof LeafVeins !== 'undefined' ? LeafVeins : typeof require !== 'undefined' ? require('./leaf-veins.js') : null;
  const SS = 2, PI = Math.PI;        // map texels per pixel, as in leaf-render.js
  function hash(a, b, s) { let h = 2166136261 ^ Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(s, 2246822519); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 2654435761); return ((h ^ h >>> 15) >>> 0) / 4294967296; }
  const keyed = seed => { const f = key => { let h = 5381; for (let i = 0; i < key.length; i++) h = Math.imul(h, 33) ^ key.charCodeAt(i); return hash(h, 17, seed); }; f.in = (key, a, b) => a + (b - a) * f(key); return f; };
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mixv = (a, b, t) => a + (b - a) * t;

  // Leaf length in plant pixels (the lab shows 3 screen pixels for each). Few leaves when they are big, many when small.
  const SIZES = { tiny: [5, 8, 1], small: [8, 14, 2], medium: [14, 24, 3], large: [24, 40, 2.2], huge: [40, 65, 1], giant: [65, 100, 0.4] };   // from, to, weight
  const STRUCTURES = { single: 'One blade', pair: 'Pair', trio: 'Trio', feather: 'Feather', fan: 'Fan', wheel: 'Wheel', chain: 'Chain', fork: 'Forking', feather2: 'Double feather', trio2: 'Triple trio' };
  const STR_W = { single: 11, pair: 0.6, trio: 1, feather: 2.6, fan: 1.6, wheel: 0.9, chain: 1, fork: 0.9, feather2: 0.9, trio2: 0.5 };
  const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[e.length - 1][0]; };
  const HOLES = { slots: 1.4, scatter: 1, lace: 0.8, window: 0.7 };
  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w);

  // ---- the leaf's stalk: none, short or (now and then) very long. Leaves in several parts always have one.
  // How likely each is, with the lean and the user's say on it, and which one a leaf has
  const leant = (p, m = 1) => m === 1 ? p : p * m / (1 - p + p * m), STALKS = { none: 'None', short: 'Short', long: 'Very long' };
  function stalks(single, lean = {}) { const some = single ? leant(0.55, lean.stalk) : 1, long = leant(0.08, lean.longstalk); return say('stalk', { none: (1 - some) * (1 - long), short: some * (1 - long), long }); }
  const stalkOf = g => g.stalk === 0 ? 'none' : g.stalk < 0.5 ? 'short' : 'long';

  // ---------------------------------------------------------------- the roll
  // opts.lean: multipliers on the odds, from the plant type and stem (leaf-lean.js). Without it every leaf is pure chance.
  // Loud features (cuts, holes, a showy edge, a strange tip…) share a budget, so a leaf has one or two of them, not all.
  function roll(seed, opts = {}) {
    const R = keyed(seed), g = { seed }, lean = opts.lean || {}, ln = k => lean[k] ?? 1;
    const by = (w, name = k => k) => opts.lean ? Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x * ln(name(k))])) : w;      // weights
    const odds = (p, k) => { const m = ln(k); return m === 1 ? p : p * m / (1 - p + p * m); };      // a single chance
    g.size = opts.size || pick(Object.fromEntries(Object.entries(SIZES).map(([k, v]) => [k, v[2]])), R('size'));
    g.len = mixv(SIZES[g.size][0], SIZES[g.size][1], R('len'));
    g.flesh = opts.flesh ?? (opts.shade ? Shade.FORMS[opts.shade][1] : R('flesh') < 0.2);
    g.str = opts.str || pick(by(g.flesh ? { ...STR_W, feather2: 0.1, trio2: 0.1, feather: 1.2, chain: 2 } : STR_W, k => k === 'fan' ? 'fan2' : k), R('str'));
    const single = g.str === 'single'; let budget = (R('wild') < 0.1 ? 4 : R('wild') < 0.55 ? 2 : 1) - (single ? 0 : 1);
    const loud = (key, chance, cost = 1) => budget >= cost && R(key) < chance ? (budget -= cost, true) : false;
    g.b = rollBlade(R, g, single, loud, by, odds);
    g.asym = R('asym') < 0.12 ? R.in('asym2', 0.35, 0.75) * (R('asym3') < 0.5 ? -1 : 1) : R.in('asym2', -0.08, 0.08);     // one half narrower
    g.wob = R('wob') < 0.2 ? R.in('wob2', 0.15, 0.32) : R.in('wob2', 0.03, 0.12);      // no outline is perfectly regular
    const st = stalks(single, lean), stalk = opts.stalk || (R('stl') < st.long / (st.none + st.short + st.long) ? 'long' : R('stalk') < st.none / (st.none + st.short) ? 'none' : 'short');
    g.stalk = stalk === 'none' ? 0 : stalk === 'long' ? R.in('stl2', 0.7, g.len > 40 ? 1 : 1.7) : opts.stalk ? R.in('stalk2', 0.15, 0.35) : single ? R.in('stalk2', 0.05, 0.35) : R.in('stalk2', 0.06, 0.3);      // a short one that was asked for is never too short to see
    if (!single) g.lay = {
      n: R('ln'), end: R('lend'), alt: R('lalt') < 0.3, angle: R.in('lang', 0.6, 1.5), env: R('lenv'), leaf: R('lleaf'), bend: R('lbend') < 0.4 ? R.in('lb2', -1.3, 1.3) : R.in('lb2', -0.25, 0.25),
      spread: R('lspread'), start: R.in('lstart', 0.05, 0.3),
    };
    g.v = Veins.roll(R, g, opts); g.d = Deco.roll(R, g, opts);
    // one star per leaf: a pattern and a lot of veins drown each other, so one of them steps back
    const busy = g.d.pat !== 'none' && g.d.pat !== 'painted', dense = !['none', 'midrib'].includes(g.v.lay) && (g.v.lay === 'web' || g.v.lay === 'parallel' || g.v.style === 'soft' || g.v.style === 'dotted' || g.v.style === 'dashed' || g.v.n > 0.35);
    if (busy && dense && g.d.pat !== 'echo') {
      const r = R('star'), calmV = !opts.veins, calmD = !opts.deco;
      if (calmV && (r < 0.6 || !calmD || typeof PlantGen !== 'undefined' && PlantGen.liked('leafpattern', 'none') === 0)) { g.v.lay = R('star2') < 0.6 ? 'midrib' : 'none'; if (g.v.style === 'soft' || g.v.style === 'dotted' || g.v.style === 'dashed') g.v.style = 'tapered'; }
      else if (calmD) g.d.pat = 'none';
    }
    g.s = Shade.roll(R, g, opts); g.c = Color.roll(R, opts); g.w = Vary.roll(R, g, opts); g.m = Move.roll(R, g, opts);
    return g;
  }
  function rollBlade(R, g, single, loud, by, odds) {
    const b = { kind: 'long', edge: 'smooth', cut: 0, holes: 'none', tip: 'plain', base: 'plain', curve: R.in('curve', -0.3, 0.3), snake: 0, waist: 0 };
    if (g.flesh) {      // fat shapes: beads, fingers, paddles, drops, claws
      const k = pick(by({ bead: 1, finger: 1.4, paddle: 1.2, drop: 1.1, claw: 1, plank: 0.6 }), R('fat')); b.fat = k;
      const T = { bead: [0.38, 0.5, 0.5, 0.7, 0.7], finger: [0.1, 0.17, 0.5, 0.8, 0.8], paddle: [0.2, 0.34, 0.74, 0.35, 0.75], drop: [0.2, 0.36, 0.3, 0.72, 0.25], claw: [0.11, 0.2, 0.22, 0.75, 0.3], plank: [0.14, 0.24, 0.5, 0.95, 0.95] }[k];
      b.asp = R.in('asp', T[0], T[1]); b.m = clamp(T[2] + R.in('m', -0.08, 0.08), 0.1, 0.9); b.fb = clamp(T[3] + R.in('fb', -0.08, 0.08)); b.ft = clamp(T[4] + R.in('ft', -0.08, 0.08));
      if (k === 'claw') b.curve = R.in('curve', 0.7, 1.9) * (R('cs') < 0.5 ? -1 : 1); else if (k === 'finger') b.curve = R.in('curve', -0.9, 0.9);
      if (single && loud('fatcut', 0.14)) { b.tip = R('fatn') < 0.5 ? 'notch' : 'fork'; b.tipd = b.tip === 'fork' ? R.in('td', 0.3, 0.55) : R.in('td', 0.1, 0.22); b.ft = 0.9; b.m = Math.max(b.m, 0.6); }
      if (loud('fatedge', odds(0.15, 'spiky'))) { b.edge = 'spiky'; b.es = R('es'); b.ea = R.in('ea', 0.3, 0.6); }
      if (loud('fathole', 0.07)) b.holes = 'window';
      return b;
    }
    const spread = by({ disc: 1, fan: 1.2, star: 1.3 }), along = by(single ? { needle: 0.7, ribbon: 1.1, lance: 1.6, oval: 2, wide: 1.4 } : { needle: g.str === 'chain' ? 0 : 1, ribbon: g.str === 'chain' ? 0 : 1, lance: 1.8, oval: 2, wide: 1.2 });
    const sum = w => Object.values(w).reduce((a, x) => a + x, 0), pr = 0.3 * sum(spread) / 3.5, pl = 0.7 * sum(along) / 6.8;
    if (single && R('radial') < (Math.abs(pr + pl - 1) < 1e-9 ? 0.3 : pr / (pr + pl))) {        // blades that spread from the stalk instead of along a midrib
      b.kind = 'radial'; b.style = pick(spread, R('rad'));
      b.spread = b.style === 'disc' ? PI : b.style === 'fan' ? R.in('sp', 0.45, 1.5) : R('sp') < 0.4 ? PI : R.in('sp', 1.4, 2.7); b.fall = b.style === 'star' && b.spread < PI ? R.in('fall', 0.15, 0.65) : 0;
      b.corner = R.in('corner', 0.05, 0.6); b.off = b.style === 'disc' ? R.in('off', 0, 0.45) : 0;
      if (b.style === 'star' || (b.style === 'fan' && loud('fcut', odds(0.5, 'cut')))) { b.cut = R.in('cutd', 0.25, 0.85); b.cn = b.style === 'star' ? 3 + Math.floor(R('cn') * (b.spread > 2.8 ? 9 : 6)) : 2 + Math.floor(R('cn') * 9); b.ck = R('ck') < 0.5 ? R.in('ck2', 0.9, 1.8) : R.in('ck2', 2.5, 7); }
    } else {
      const o = pick(along, R('out')); b.out = o;
      const A = { needle: [0.022, 0.04], ribbon: [0.05, 0.1], lance: [0.12, 0.2], oval: [0.22, 0.36], wide: [0.38, 0.55] }[o];
      b.asp = R.in('asp', A[0], A[1]); b.m = R.in('m', 0.15, 0.85); b.fb = R('fb') < 0.5 ? R.in('fb2', 0.25, 0.7) : R.in('fb2', 0.05, 1); b.ft = R('ft') < 0.5 ? R.in('ft2', 0.25, 0.7) : R.in('ft2', 0.05, 1);
      const thin = o === 'needle' || o === 'ribbon';
      const hb = by({ heart: 0.62, arrow: 0.38 }), hs = hb.heart + hb.arrow;
      if (!thin && R('base') < (hs === 1 ? 0.34 : 0.34 * hs / (0.66 + 0.34 * hs))) { b.base = R('base2') < hb.heart / hs ? 'heart' : 'arrow'; b.back = b.base === 'heart' ? R.in('back', 0.1, 0.3) : R.in('back', 0.15, 0.45); b.m = b.base === 'heart' ? R.in('m', 0.22, 0.42) : R.in('m', 0.1, 0.25); b.fb = b.base === 'heart' ? R.in('fb', 0.62, 0.8) : 0.95; b.gap = R.in('gap', 0.15, 0.6); }
      if (thin && loud('snake', odds(0.22, 'snake'))) b.snake = R.in('sn', 0.5, 1) * (0.6 + 0.8 * R('sn3')), b.snakeN = R.in('sn2', 1, 2.6);
      else if (R('bow') < odds(0.2, 'curl')) b.curve = R.in('curve', 0.6, thin ? 2.4 : 1.3) * (R('cs') < 0.5 ? -1 : 1);
      if (!thin && loud('waist', odds(0.09, 'waist'))) { b.waist = R.in('wa', 0.35, 0.75); b.wt = R.in('wt', 0.35, 0.6); }
      const tw = by({ tail: 0.13, notch: 0.07, forktip: 0.07, plain: 0.73 }), ts = sum(tw), t = R('tip') * ts, t1 = tw.tail, t2 = t1 + tw.notch, t3 = t2 + tw.forktip; if (t < t1 && o !== 'needle') { b.tip = 'tail'; b.tipd = R.in('td', 0.12, 0.34); b.ft = R.in('ft3', 0.05, 0.5); } else if (t < t2 && !thin) { b.tip = 'notch'; b.tipd = R.in('td', 0.08, 0.25); } else if (t < t3 && o !== 'needle' && loud('fork', 1)) { b.tip = 'fork'; b.tipd = R.in('td', 0.3, 0.65); }
      if (b.tip === 'notch' || b.tip === 'fork') { b.ft = R.in('ft3', 0.8, 1); b.m = Math.max(b.m, 0.5); if (b.base !== 'plain') b.m = 0.45; }
      if (o !== 'needle' && loud('cut', odds((single ? 0.34 : 0.1) * (o === 'ribbon' ? 0.6 : 1), 'cut'))) { b.cut = R.in('cutd', 0.3, 0.9); b.cs = R.in('cs1', 0.09, 0.24); b.ck = R('ck') < 0.55 ? R.in('ck2', 1.1, 2.5) : R.in('ck2', 3, 9); b.slant = R.in('slant', 0, 1.1); b.calt = R('calt') < 0.25; b.lyre = R('lyre') < 0.25 ? R.in('ly', 0.5, 0.75) : 0.9; if (o === 'ribbon') b.asp *= 1.8; }
    }
    if (single && b.out !== 'needle' && b.out !== 'ribbon' && loud('hole', odds(0.2, 'hole'))) { b.holes = pick(say('holes', { ...HOLES, slots: b.kind === 'long' ? HOLES.slots : 0 }), R('hk')); b.hs = R('hs'); }
    const ew = by({ wavy: 1.2, round: 1, saw: 1.4, spiky: 0.8, ragged: 0.7, fringe: 0.6 }), em = Object.values(ew).reduce((a, x) => a + x, 0) / 5.7;
    if (b.out !== 'needle' && R('edge') < (Math.abs(em - 1) < 1e-9 ? 0.5 : em / (1 + em))) {
      const e = pick(ew, R('edge2'));
      if (e === 'wavy' || e === 'round' || e === 'saw' || loud('edge3', 1)) { b.edge = e; b.es = R('es'); b.ea = R('ea'); }
    }
    return b;
  }

  // Small leaves can't hold fine structure: fewer leaflets, no holes, no teeth. L in screen pixels.
  function simplify(g0, L) {
    const g = { ...g0, b: { ...g0.b } }, b = g.b;
    if (L < 44) { if (g.str === 'feather2') g.str = 'feather'; if (g.str === 'trio2') g.str = 'trio'; }
    if (L < 15 && !['pair', 'trio', 'single'].includes(g.str)) g.str = g.str === 'chain' ? 'single' : 'trio';
    const w = (b.asp || 0.5) * L; if (g.str !== 'single' || w < 9) { if (w < 9) b.holes = 'none'; }
    if (L < 22) { b.edge = 'smooth'; b.cut = L < 14 ? 0 : b.cut; }
    return g;
  }

  // ---------------------------------------------------------------- blades: is a point on the blade, and where
  const F = { u: 0, v: 0, t: 0, e: 0, hw: 0 };    // result of the last hit: along, across, 0..1 along, 0..1 rib to edge, half-width there
  function full(x, f) {        // how a side fills out from its end to the widest point: hollow, straight, round, square
    if (x <= 0) return 0; if (x >= 1) return 1; let a, b;
    if (f < 0.33) { a = 1; b = 1.7 - f / 0.33 * 0.7; } else if (f < 0.66) { const q = (f - 0.33) / 0.33; a = 1 + q; b = 1 - 0.5 * q; } else { const q = (f - 0.66) / 0.34; a = 2 + 5 * q; b = 0.5 - 0.22 * q; }
    return Math.pow(1 - Math.pow(1 - x, a), b);
  }
  const noise1 = (x, s) => { const i = Math.floor(x), f = x - i, q = f * f * (3 - 2 * f); return mixv(hash(i, 3, s), hash(i + 1, 3, s), q); };
  function edgeWave(kind, x, s) {        // 0..1 outward, x counts teeth
    const i = Math.floor(x), f = x - i;
    if (kind === 'wavy') return 0.5 + 0.5 * Math.sin(2 * PI * x);
    if (kind === 'round') return Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
    if (kind === 'saw') return f < 0.75 ? f / 0.75 : (1 - f) / 0.25;
    if (kind === 'spiky') return Math.max(0, 1 - Math.abs(2 * f - 1) * 2.2) * (0.6 + 0.8 * hash(i, 5, s));
    if (kind === 'ragged') return noise1(x * 1.7, s) * 0.6 + noise1(x * 4.3, s + 1) * 0.4;
    if (kind === 'fringe') return f < 0.36 ? 0.55 + 0.45 * hash(i, 6, s) : 0;
    return 0;
  }
  function makeBlade(b, L, seed, asym, mirror, wob = 0, own = seed) {      // own: this one leaf's seed, for holes and wobble
    if (b.kind === 'radial') L /= Math.max(1 - Math.min(0, Math.cos(b.spread)), 1.6 * Math.sin(Math.min(b.spread, PI / 2)));      // L is the whole leaf, not its radius
    const teeth = b.edge !== 'smooth', long = b.kind === 'long';
    const tooth = teeth ? Math.max(b.edge === 'fringe' ? 2.8 : 3.6, L * (b.edge === 'wavy' ? 0.12 + 0.14 * b.es : b.edge === 'spiky' ? 0.07 + 0.1 * b.es : 0.035 + 0.09 * b.es)) : 1;
    const amp = !teeth ? 0 : Math.min(L * 0.16, Math.max(1.3, tooth * (b.edge === 'fringe' ? 1.6 + 1.6 * b.ea : b.edge === 'spiky' ? 0.5 + 0.6 * b.ea : b.edge === 'wavy' ? 0.18 + 0.22 * b.ea : b.edge === 'ragged' ? 0.6 + 0.7 * b.ea : 0.35 + 0.4 * b.ea)));
    const W = Math.max(0.75, (b.asp || 0) * L), back = (b.back || 0) * L, th = b.tip === 'tail' ? 1 - b.tipd : 1, curve = (b.curve || 0) * mirror, Rc = Math.abs(curve) > 0.02 ? L / curve : 0, sg = Math.sign(Rc), snakeA = b.snake * L * 0.045 * mirror;
    const cn = long ? Math.max(5, (b.cs || 1) * L) : 0;   // room for one lobe
    const slotN = Math.max(8, L * (0.1 + 0.07 * (b.hs || 0))), cell = Math.max(5, L * (0.07 + 0.08 * (b.hs || 0)));
    // The smaller the holes, the freer they are: one big hole only drifts around the widest part, long holes keep their rows
    // but shift along them, scattered holes and lace land anywhere.
    const J = k => hash(k, 61, own) * 2 - 1, wr = (0.7 + 0.45 * (b.hs ?? 0.5)) * (1 + 0.16 * J(1)), wu = long ? L * mixv(0.5, b.m, 0.6) + L * 0.07 * J(2) : L * (0.5 + 0.07 * J(2)), wv = long ? W * 0.16 * J(3) : L * 0.12 * J(3), rows = 0.5 * J(4);
    const holed = (u, v, t, e, side, room) => {        // room: distance to the outer edge
      if (b.holes === 'none') return false;
      if (b.holes === 'slots') { const p = (u - Math.abs(v) * 0.8) / slotN + side * 0.23 + 40 + rows, i = Math.floor(p), z = 0.6 + 0.55 * hash(i, side + 7, own), at = 0.42 + 0.2 * hash(i, side + 11, own); return hash(i, side + 9, own) < 0.8 && t > 0.08 && t < 0.9 && room > 2 && ((p - i - 0.5) / (0.3 * z)) ** 2 + ((e - at) / (0.3 * z)) ** 2 < 1; }
      if (b.holes === 'window') { const r = (long ? 0.55 * W : 0.27 * L) * wr; return room > Math.max(2.4, (long ? 0.24 * W : 0.11 * L)) && t > 0.1 && t < 0.9 && ((u - wu) / (long ? r * 1.6 : r)) ** 2 + ((v - wv) / r) ** 2 < 1; }
      if (room < 2.2 || (long && Math.abs(v) < 1.6)) return false;
      const X = u / cell + 50, Y = v / cell + 50, I = Math.floor(X), K = Math.floor(Y); let a1 = 9, a2 = 9, wi = 0, wj = 0;
      for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const D = Math.hypot(I + x + 0.15 + 0.7 * hash(I + x, K + y, own) - X, K + y + 0.15 + 0.7 * hash(I + x + 500, K + y, own) - Y); if (D < a1) { a2 = a1; a1 = D; wi = I + x; wj = K + y; } else if (D < a2) a2 = D; }
      return b.holes === 'lace' ? (a2 - a1) * cell * 0.5 > 1.3 : hash(wi, wj + 900, own) < 0.5 && a1 < 0.14 + 0.28 * hash(wi, wj + 300, own);
    };
    if (long) {
      const lobeAt = (u, av, side) => { const p = (u - av * b.slant) / cn + (b.calt && side ? 0.5 : 0) + 20, c = Math.abs(p - Math.floor(p) - 0.5) * 2; return Math.pow(c, b.ck); };
      const half = (T, side) => {        // half-width of the uncut blade, T 0 (back) .. 1 (tip)
        const Tm = T / th; let hw = Tm < b.m ? full(Tm / b.m, b.fb) : full((1 - Tm) / (1 - b.m), b.ft);
        if (th < 1 && Tm > b.m) hw = Math.max(hw, 0.2 * Math.pow(clamp((1 - T) / (1 - th * 0.85)), 1.2));
        if (b.waist) hw *= 1 - b.waist * Math.exp(-(((T - b.wt) / 0.13) ** 2));
        return hw * W * (1 + (side ? asym : -asym) * 0.5) * (1 + wob * 1.6 * (noise1(T * 4.5 + (side ? 40 : 0), own) - 0.5));
      };
      const hit = (x, y) => {
        let u = x, v = y;
        if (Rc) { const dy = Rc - y, r = Math.hypot(x, dy), a = Math.abs(Rc); u = Math.atan2(x, dy * sg) * a; v = sg * (a - r); }
        if (snakeA) v -= snakeA * Math.sin(2 * PI * b.snakeN * u / L) * Math.min(1, u / L * 4);
        if (u >= L || u <= -back) return false;
        const T = (u + back) / (L + back), t = clamp(u / L), side = v * mirror < 0 ? 1 : 0, av = Math.abs(v); if (av > W * 1.8 + amp + 1) return false;
        let hw = half(T, side); const env = hw;
        if (b.cut) { const fade = clamp((1 - T) / Math.max(0.02, 1 - b.lyre)) * clamp(T * 7); hw *= 1 - b.cut * fade * lobeAt(u, av, side); hw = Math.max(hw, Math.min(env, 1)); }
        if (teeth) hw += amp * (edgeWave(b.edge, (u - av * 0.25) / tooth + 30 + (side ? 0.37 : 0), seed + side) - (b.edge === 'wavy' || b.edge === 'round' || b.edge === 'ragged' ? 0.5 : 0.15)) * clamp(env / (amp + 1)) * clamp(Math.min(T * 9, (1 - T) * 9));
        if (av > Math.max(hw, 0.7 * clamp((1 - T) * 20))) return false;
        if (u < 0) { const q = -u / back; if (av < (b.base === 'heart' ? 0.6 + b.gap * W * Math.pow(q, 0.7) : W * 0.92 * Math.pow(q, 0.85))) return false; }
        if (b.tip === 'notch' || b.tip === 'fork') { const q = (t - 1 + b.tipd) / b.tipd; if (q > 0 && av < W * (b.tip === 'fork' ? 0.75 : 0.6) * Math.pow(q, 0.8)) return false; }
        const e = clamp(av / Math.max(env, 1)); if (holed(u, v, t, e, side, hw - av)) return false;
        F.u = u; F.v = v; F.t = t; F.e = e; F.hw = Math.max(env, 1); return true;
      };
      const pts = []; for (let i = -4; i <= 24; i++) { const u = i < 0 ? i / 4 * back : i / 24 * L; pts.push(Rc ? [Rc * Math.sin(u / Rc), Rc - Rc * Math.cos(u / Rc)] : [u, 0]); }
      return { hit, pts, pad: W * (1 + Math.abs(asym) * 0.5) * (1 + wob * 0.8) + amp + Math.abs(snakeA) + 1.5, L, W, about: {       // for the veins
        kind: 'long', L, W, back, mirror, half: (u, side) => half(clamp((u + back) / (L + back)), side), lobes: b.cut ? { step: cn, slant: b.slant, alt: b.calt } : null, slots: b.holes === 'slots' ? { step: slotN, shift: rows } : null,
        world: (u, v) => { if (snakeA) v += snakeA * Math.sin(2 * PI * b.snakeN * u / L) * Math.min(1, u / L * 4); return Rc ? [(Rc - v) * Math.sin(u / Rc), Rc - (Rc - v) * Math.cos(u / Rc)] : [u, v]; } } };
    }
    // radial: everything measured from the stalk
    const S = b.spread, off = b.off || 0;
    const hit = (x, y) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x), aa = Math.abs(a); if (aa > S || r > L * 1.55 + amp) return false;
      let R = L * (S >= PI && off ? (1 - off) / (1 - off * Math.cos(a)) : 1 - b.fall * (aa / S) ** 2);
      if (S < PI && r > 0.5) { const ex = (S - aa) * r; if (ex < 0.4) return false; }
      const side = a * mirror < 0 ? 1 : 0; R *= 1 + (side ? asym : -asym) * 0.4 * Math.min(1, Math.abs(Math.sin(a)) * 1.5);
      R *= 1 + wob * (Math.sin(2 * a + own % 97) * 0.5 + Math.sin(3 * a + own % 89) * 0.4); if (S < PI) R *= 1 - (b.corner || 0) * Math.pow(aa / S, 5);
      const env = R; let e = r / R;
      if (b.cut) { const p = (a + S) / (2 * S) * b.cn, i = Math.min(b.cn - 1, Math.floor(p)), c = Math.abs(p - i - 0.5) * 2; R *= (1 - b.cut * Math.pow(c, b.ck)) * (0.9 + 0.2 * hash(i, 4, seed)); e = c * clamp(r / L * 3); }
      if (teeth) R += amp * (edgeWave(b.edge, a * L * 0.8 / tooth + 60, seed) - 0.4) * clamp(R / L * 3);
      if (r > R) return false;
      if (holed(x, y, r / env, r / env, side, S < PI ? Math.min(R - r, (S - aa) * r) : R - r)) return false;
      F.u = r; F.v = b.cut ? (a < 0 ? -1 : 1) * e * L * 0.3 : (a < 0 ? -1 : 1) * r * Math.abs(Math.sin(a)); F.t = clamp(r / env); F.e = b.cut || S >= PI ? e : clamp(aa / S); F.hw = L * 0.4; return true;
    };
    return { hit, pts: [[0, 0]], pad: L * 1.35 + amp + 1.5, L, W: L * 0.5, about: { kind: 'radial', L, W: L * 0.5, S, back: 0, mirror, rays: b.cut ? b.cn : 0 } };
  }

  // ---------------------------------------------------------------- structures: where the blades and stalks go
  function layout(g, L) {
    const st = g.stalk * L, q = g.lay, B = [], S = [], b = g.b, H = (i, k) => hash(i, k, g.seed), few = q?.few ?? 1;
    const thick = Math.max(1, Math.min(6, 0.7 + L * (g.flesh ? 0.022 : 0.009) * (g.str === 'single' ? 0.5 + 1.6 * (b.kind === 'radial' ? 0.45 : b.asp) : 0.8)));      // heavy leaves get a stouter stalk
    const blade = (x, y, a, l, mirror = 1) => { if (l >= 2.5) B.push({ x, y, a, l, mirror }); };
    const line = (P, w = 1) => S.push({ P, w });
    if (g.str === 'single') { if (st > 1) line([[0, 0], [st + 1, 0]], thick); blade(st, 0, 0, L); return { B, S }; }
    const wide = b.asp || 0.3, along = (len, bend) => s => { const k = bend / len; return Math.abs(k) < 1e-4 ? [s, 0, 0] : [Math.sin(k * s) / k, (1 - Math.cos(k * s)) / k, k * s]; };
    const at = (x, y, a, p) => [x + Math.cos(a) * p[0] - Math.sin(a) * p[1], y + Math.sin(a) * p[0] + Math.cos(a) * p[1]];
    const fan = (x, y, a, n, spread, l, fall) => { const order = [...Array(n).keys()].sort((i, j) => Math.abs(j - (n - 1) / 2) - Math.abs(i - (n - 1) / 2)); for (const i of order) { const f = n > 1 ? i / (n - 1) * 2 - 1 : 0; blade(x, y, a + f * spread / 2, l * (1 - fall * f * f) * (0.93 + 0.14 * H(i, 31)), f < 0 ? -1 : 1); } };
    const feather = (x, y, a, len, small) => {
      const endB = q.end < 0.6, ax = along(len, q.bend * (small ? 0.5 : 1)), ll = len * (small ? 0.34 : mixv(0.2, 0.5, q.leaf)), rl = endB ? len - ll * 0.75 : len;
      const gap = Math.max(small ? 3.4 : 4.2, ll * wide * 2 * mixv(0.75, 1.5, q.spread)), s0 = len * (small ? 0.12 : q.start), n = Math.max(2, Math.round(few * Math.min(small ? 7 : 16, Math.floor((rl - s0) / gap) + 1))), P = []; for (let i = 0; i <= 14; i++) P.push(at(x, y, a, ax(rl * i / 14)));
      line(P, small ? 1 : Math.max(1, thick * 0.7)); const env = f => q.env < 0.35 ? 1 - 0.65 * f : q.env < 0.7 ? 0.45 + 0.55 * Math.sin(PI * (0.12 + 0.8 * f)) : q.env < 0.85 ? 1 : 0.4 + 0.6 * f;
      for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const f = n > 1 ? i / (n - 1) : 0, s = Math.min(rl, s0 + (rl - s0) * f + (q.alt && sd > 0 ? gap * 0.5 : 0)), p = ax(s), o = at(x, y, a, p); blade(o[0], o[1], a + p[2] + sd * q.angle * (1 - 0.25 * f), ll * env(f) * (0.92 + 0.16 * H(i, sd + 40)), sd); }
      const p = ax(rl), o = at(x, y, a, p); if (endB) blade(o[0], o[1], a + p[2], ll * Math.max(env(1), 0.55), 1);
      else if (!small && q.end > 0.82) { const C = [o]; let A = a + p[2], X = o[0], Y = o[1]; for (let i = 0; i < 26; i++) { A += 0.06 + i * 0.022; const d = len * 0.022; X += Math.cos(A) * d; Y += Math.sin(A) * d; C.push([X, Y]); } line(C); }     // climbing tendril
    };
    line([[0, 0], [st, 0]], thick); const l = L * 0.62;
    if (g.str === 'pair') fan(st, 0, 0, 2, mixv(0.6, 2.6, q.spread), L * 0.75, 0);
    else if (g.str === 'trio') fan(st, 0, 0, 3, mixv(1.4, 3.6, q.spread), L * 0.68, mixv(0, 0.35, q.env));
    else if (g.str === 'fan') fan(st, 0, 0, Math.max(3, Math.round(few * (4 + Math.floor(q.n * 7)))), mixv(1.6, 4.6, q.spread), l, mixv(0, 0.5, q.env));
    else if (g.str === 'wheel') { const n = Math.max(4, Math.round(few * (5 + Math.floor(q.n * 9)))); for (let i = 0; i < n; i++) blade(st, 0, i / n * 2 * PI + 0.2, L * 0.5 * (q.alt && i % 2 ? 0.6 : 1) * (0.94 + 0.12 * H(i, 33)), i % 2 ? 1 : -1); }
    else if (g.str === 'chain') { const n = Math.max(2, Math.round(few * (2 + Math.floor(q.n * 5)))), r = mixv(0.72, 1.18, q.env); let sum = 0, x = st, y = 0, a = 0; for (let i = 0; i < n; i++) sum += r ** i; for (let i = 0; i < n; i++) { const d = L * 1.1 * r ** i / sum; a += (q.bend / n) + (H(i, 35) - 0.5) * 0.25; const X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; line([[x, y], [X, Y]]); blade(x, y, a, d * 1.06, i % 2 ? 1 : -1); x = X; y = Y; } }
    else if (g.str === 'fork') { const dep = L < 40 ? 2 : q.n < 0.55 ? 2 : 3, sp = mixv(0.35, 0.85, q.spread); const go = (x, y, a, d, k) => { if (!k) return blade(x, y, a, L * mixv(0.3, 0.5, q.leaf), a < 0 ? -1 : 1); for (const sd of [-1, 1]) { const A = a + sd * sp * (0.8 + 0.4 * H(k * 7 + sd + Math.round(a * 9), 37)), X = x + Math.cos(A) * d, Y = y + Math.sin(A) * d; line([[x, y], [X, Y]]); go(X, Y, A, d * 0.75, k - 1); } }; go(st, 0, 0, L * 0.26, dep); }
    else if (g.str === 'trio2') { const sp = mixv(0.8, 1.3, q.spread); for (const i of [-1, 1, 0]) { const A = i * sp, d = L * (i ? 0.3 : 0.42), X = st + Math.cos(A) * d, Y = Math.sin(A) * d; line([[st, 0], [X, Y]]); fan(X, Y, A, 3, mixv(1.4, 2.6, q.env), L * 0.36, 0.15); } }
    else if (g.str === 'feather') feather(st, 0, 0, L * 0.95, false);
    else if (g.str === 'feather2') { const len = L * 0.92, n = Math.max(2, Math.round(few * (3 + Math.floor(q.n * 4)))), ax = along(len, q.bend * 0.6), P = []; for (let i = 0; i <= 14; i++) P.push(at(st, 0, 0, ax(len * 0.62 * i / 14))); line(P); for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const f = i / (n - 1), p = ax(len * (0.1 + 0.5 * f)), o = at(st, 0, 0, p); feather(o[0], o[1], p[2] + sd * mixv(1.25, 0.6, f), len * mixv(0.42, 0.3, f), true); } const p = ax(len * 0.62), o = at(st, 0, 0, p); feather(o[0], o[1], p[2], len * 0.38, true); }
    return { B, S };
  }

  // ---------------------------------------------------------------- maps. L: length in screen pixels.
  // Gives per texel: which blade, where on it, and the distance to the nearest edge.
  // Holes and cuts can leave bits hanging in the air: keep only what is joined to the leaf's biggest piece or to its base.
  function dropLoose(id, w, h, back, H) {
    const part = new Int32Array(w * h), size = [0], stack = []; let base = 0, best = 0;
    for (let o = 0; o < id.length; o++) { if (!id[o] || part[o]) continue; const c = size.length; let n = 0; part[o] = c; stack.push(o); while (stack.length) { const q = stack.pop(); n++; for (const p of [q - 1, q + 1, q - w, q + w]) if (id[p] && !part[p]) { part[p] = c; stack.push(p); } } size.push(n); if (n > size[best]) best = c; }
    for (let r = 0; r < 12 && !base; r++) for (let j = -r; j <= r && !base; j++) for (let i = -r; i <= r; i++) { const c = part[(H / 2 * SS + j) * w + back * SS + i]; if (c) { base = c; break; } }
    for (let o = 0; o < id.length; o++) if (part[o] && part[o] !== best && part[o] !== base) id[o] = 0;
    return best === base;
  }
  // leaf: which leaf of the plant this is; every leaf gets its own holes and wobble, the rest is the plant's
  function build(g0, L, leaf = 0) {
    if (g0.float) return Floats.build(g0, L, leaf);
    const g = simplify(g0, L), { B, S } = layout(g, L); let x0 = -1, x1 = 1, y = 1;
    const blades = B.map((o, i) => { const m = makeBlade(g.b, o.l, g.seed + i * 13, g.asym * o.mirror, o.mirror, g.wob, g.seed + i * 13 + leaf * 7919), c = Math.cos(o.a), s = Math.sin(o.a); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [px, py] of m.pts) { const X = o.x + px * c - py * s, Y = o.y + px * s + py * c; a0 = Math.min(a0, X - m.pad); a1 = Math.max(a1, X + m.pad); b0 = Math.min(b0, Y - m.pad); b1 = Math.max(b1, Y + m.pad); } x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y = Math.max(y, -b0, b1); return { ...o, ...m, own: g.seed + i * 13 + leaf * 7919, c, s, box: [a0, a1, b0, b1], D: 0 }; });
    for (const o of S) for (const [px, py] of o.P) { x0 = Math.min(x0, px - 2); x1 = Math.max(x1, px + 2); y = Math.max(y, Math.abs(py) + 2); }
    const back = Math.ceil(-x0) + 1, H = 2 * Math.ceil(y + 1), w = (Math.ceil(x1) + 1 + back) * SS, h = H * SS, n = w * h;
    const id = new Uint16Array(n), t = new Float32Array(n), e = new Float32Array(n), u = new Float32Array(n), v = new Float32Array(n), hw = new Float32Array(n), d = new Float32Array(n);
    const STALK = 65535;
    for (const o of S) for (let i = 1; i < o.P.length; i++) { const [ax, ay] = o.P[i - 1], [bx, by] = o.P[i], N = Math.ceil(Math.hypot(bx - ax, by - ay) * SS * 1.5) + 1, r = o.w * 0.5 * SS + 0.35, q = Math.ceil(r); for (let k = 0; k <= N; k++) { const X = (mixv(ax, bx, k / N) + back) * SS, Y = (mixv(ay, by, k / N) + H / 2) * SS; for (let j = -q; j <= q; j++) for (let l = -q; l <= q; l++) { const px = Math.floor(X) + l, py = Math.floor(Y) + j; if ((px + 0.5 - X) ** 2 + (py + 0.5 - Y) ** 2 <= r * r && px >= 0 && py >= 0 && px < w && py < h) id[py * w + px] = STALK; } } }
    blades.forEach((b, i) => { const [a0, a1, b0, b1] = b.box, i0 = Math.max(0, Math.floor((a0 + back) * SS)), i1 = Math.min(w - 1, Math.ceil((a1 + back) * SS)), j0 = Math.max(0, Math.floor((b0 + H / 2) * SS)), j1 = Math.min(h - 1, Math.ceil((b1 + H / 2) * SS));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const X = (k + 0.5) / SS - back - b.x, Y = (j + 0.5) / SS - H / 2 - b.y; if (!b.hit(X * b.c + Y * b.s, -X * b.s + Y * b.c)) continue; const o = j * w + k; id[o] = i + 1; t[o] = F.t; e[o] = F.e; u[o] = F.u; v[o] = F.v; hw[o] = F.hw; } });
    if (g.b.holes !== 'none') dropLoose(id, w, h, back, H);
    // distance to the nearest edge (or to the next leaflet), in pixels
    const A = 1 / SS, G = Math.SQRT2 / SS, near = (o, p, c) => { const q = id[p] === id[o] ? d[p] + c : c * 0.5; if (q < d[o]) d[o] = q; };
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!id[o]) continue; d[o] = 1e6; if (!i || !j || i === w - 1 || j === h - 1) { d[o] = A * 0.5; continue; } near(o, o - 1, A); near(o, o - w, A); near(o, o - w - 1, G); near(o, o - w + 1, G); }
    for (let j = h - 2; j > 0; j--) for (let i = w - 2; i > 0; i--) { const o = j * w + i; if (!id[o]) continue; near(o, o + 1, A); near(o, o + w, A); near(o, o + w + 1, G); near(o, o + w - 1, G); if (id[o] !== STALK && d[o] > blades[id[o] - 1].D) blades[id[o] - 1].D = d[o]; }
    let vd = null, core = null;
    if (g.v.lay !== 'none') { vd = new Float32Array(n).fill(9); core = new Uint8Array(n); const map = { w, h, back, H, id, d, vd, core, SS }; blades.forEach((b, i) => Veins.press(Veins.trace(g.v, b.about, b.own, hash), g.v, b, i + 1, map)); }
    let far = null; const geo = { stalk: Math.max(0, g.str === 'single' ? blades.length ? blades[0].x - (blades[0].back || 0) - (g.b.kind === 'radial' && g.b.spread > PI / 2 ? L : g.b.back ? g.b.back * L : 0) : 0 : g.stalk * L), w, h, back, H, id, t, e, u, v, hw, d, vd, core, soft: g.v.style === 'soft', blades, STALK, L, g, far: () => far || (far = Render.spread(geo)) };      // far: distance to the nearest vein, everywhere
    geo.deco = Deco.paint(geo, g.d); geo.print = L > 26 && (g.d.pat === 'half' || g.d.pat === 'sym') ? g.d.pat : null;      // these two print the shading itself with bigger marks
    return geo;
  }

  const EDGE = { wavy: 'wavy edge', round: 'scalloped edge', saw: 'saw edge', spiky: 'spiky edge', ragged: 'ragged edge', fringe: 'fringed edge' }, HOLE = { slots: 'long holes', scatter: 'scattered holes', lace: 'lace', window: 'one big hole' };
  function describe(g) {
    const b = g.b, a = [g.str === 'single' ? '' : STRUCTURES[g.str].toLowerCase()];
    a.push(b.fat ? 'fleshy ' + b.fat : b.kind === 'radial' ? b.style : b.out); if (b.base !== 'plain') a.push(b.base + ' base'); if (b.cut) a.push(b.cut > 0.6 ? 'deep cuts' : 'shallow cuts'); if (b.holes !== 'none') a.push(HOLE[b.holes]);
    if (g.stalk > 0.6) a.push('long stalk'); if (b.edge !== 'smooth') a.push(EDGE[b.edge]); if (b.tip !== 'plain') a.push({ tail: 'tail tip', notch: 'notched tip', fork: 'forked tip' }[b.tip]); if (b.snake) a.push('snaking'); else if (Math.abs(b.curve) > 0.6) a.push('curved'); if (b.waist) a.push('waist'); if (Math.abs(g.asym) > 0.3) a.push('lopsided');
    if (g.v.lay !== 'none') a.push((g.v.style + ' ' + Veins.LAYOUTS[g.v.lay].toLowerCase() + ' veins').replace('midrib only veins', 'midrib'));
    a.push(Deco.describe(g.d));
    return a.filter(Boolean).join(', ');
  }
  return { keyed, dropLoose, SIZES, STRUCTURES, HOLES, STALKS, stalks, stalkOf, roll, build, simplify, describe, hash };
})();
if (typeof module !== 'undefined') module.exports = LeafShape;
