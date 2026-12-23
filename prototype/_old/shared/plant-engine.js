// Cosmic Garden plant engine: genome, expression, build, physics, drawing, render.
// Shared by prototype/plant-generator and prototype/cultivation. Load as a classic <script>.
'use strict';
// =====================================================================
//  Constants
// =====================================================================
const W = 96, H = 128, CX = W / 2, BASE_Y = H - 18;   // room below ground for drooping branches
const CARD_SCALE = 2, BIG_SCALE = 4;
// Render resolution multiplier: plant geometry is defined in a 96x128 space and
// rasterized at (W*RES)x(H*RES), so higher RES = finer pixels, same shapes.
let RES = 4;
const TAU = Math.PI * 2;
const STEM_BUDGET = 36;
const SEED_END = 0.08;    // share of the growth slider spent as a germinating seed   // bounded complexity: past this, silhouettes turn into blobs

const COLORS = [['red','#e23b2e'],['orange','#f28c1e'],['yellow','#eec21a'],['lime','#6fc22b'],
                ['cyan','#1fb7cf'],['blue','#3b5be3'],['violet','#9147d6'],['pink','#ee58a6']];
const CN = COLORS.map(c => c[0]);
// Subtle per-bloom / per-fruit brightness: a few fixed shades of the gene colour, so the
// quantizer can keep them (any shade not in the palette would snap back to the base colour).
const SHADE_STEPS = [-0.09, 0, 0.09];               // darker (mix to black) / base / lighter (mix to white)
const LEAF_SHADE_STEPS = [0, 0.08, 0.16];          // leaves only get lighter than the picked colour
const shadeIdx = r => Math.min(SHADE_STEPS.length - 1, Math.floor(r * SHADE_STEPS.length));
function shadesOf(hex, steps = SHADE_STEPS) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return steps.map(s => '#' + c.map(v => Math.round(s < 0 ? v * (1 + s) : v + (255 - v) * s)
                                              .toString(16).padStart(2, '0')).join(''));
}
const FORM_TYPES = ['stalk','rosette','tree','column','arch','spiral','tentacle','bulb'];

// Each locus = one aspect of the plant. Each feature = a perceptual axis with
// a few clearly different levels. Allele = one combination of levels.
const LOCI = [
  { id:'FORM', name:'Body plan', vis:1, features:[
    {k:'type', levels:FORM_TYPES},
    {k:'stems', levels:['one','few','many']},
    {k:'curl', levels:['straight','lean','wave','hook']} ]},
  { id:'SIZE', name:'Size', vis:1, features:[
    {k:'height', levels:['tiny','small','medium','tall','huge']},
    {k:'spread', levels:['narrow','normal','wide']} ]},
  { id:'STEM', name:'Stem', vis:1, features:[
    {k:'profile', levels:['hair','thin','cone','medium','spindle','thick','bottle','club']},
    {k:'texture', levels:['smooth','nodes','beaded','thorny']},
    {k:'wobble', levels:['none','slight','gnarly']} ]},
  { id:'BRANCH', name:'Branching', vis:1, features:[
    {k:'count', levels:['none','few','some','many','lots']},
    {k:'where', levels:['low','even','high']},
    {k:'angle', levels:['steep','rising','open','flat','drooping']},
    {k:'angleCurve', levels:['constant','wider low','wider high']},
    {k:'depth', levels:['simple','forked']},
    {k:'pattern', levels:['alternate','opposite','whorled']} ]},
  { id:'LEAF', name:'Leaf shape', vis:1, features:[
    {k:'shape', levels:['round','oval','lance','heart','lobed','fan','needle','crescent']},
    {k:'aspect', levels:['slim','normal','broad']},
    {k:'edge', levels:['smooth','serrated']},                         // modifies the outline of any shape
    {k:'pattern', levels:['midrib','holes','spotted']},               // no plain 'solid': every leaf shows some pattern
    {k:'patternSize', levels:['extra fine','fine','medium','bold']} ]},             // scale of the pattern marks
  { id:'FOLIAGE', name:'Foliage', vis:1, features:[
    {k:'size', levels:['none','small','medium','large']},
    {k:'where', levels:['along','tips','base','nodes']},
    {k:'density', levels:['sparse','normal','dense']},
    {k:'angle', levels:['up','out','droop']},
    {k:'stalk', levels:['sessile','stalked']} ]},
  { id:'FLOWER', name:'Flowers', vis:1, features:[
    {k:'count', levels:['none','single','tips','many']},
    {k:'petals', levels:['3','4','5','6','8']},
    {k:'shape', levels:['round','pointed','thin','notched']},
    {k:'size', levels:['small','medium','large']},
    {k:'color', levels:CN} ]},
  { id:'FRUIT', name:'Fruit', vis:1, features:[
    {k:'count', levels:['none','single','few','many']},
    {k:'shape', levels:['round','oval','drop','berries','spiky']},
    {k:'size', levels:['small','medium','large']},
    {k:'hang', levels:['upright','hanging']},
    {k:'color', levels:CN} ]},
  { id:'MOTION', name:'Touch response', vis:1, touch:1, features:[
    {k:'stiffness', levels:['rigid','firm','supple','floppy']},
    {k:'bounce', levels:['damped','normal','springy']},
    {k:'leaves', levels:['stiff','normal','fluttery']} ]},
  { id:'CLIMATE', name:'Climate (stat)', vis:0, features:[
    {k:'optimum', levels:['frigid','cold','cool','mild','warm','hot','scorching']},
    {k:'tolerance', levels:['narrow','medium','wide']} ]},
  { id:'WATER', name:'Water (stat)', vis:0, features:[
    {k:'need', levels:['arid','dry','moderate','moist','aquatic']},
    {k:'storage', levels:['none','some','succulent']} ]},
  { id:'SOIL', name:'Soil (stat)', vis:0, features:[
    {k:'pH', levels:['v.acidic','acidic','neutral','alkaline','v.alkaline']},
    {k:'mineral', levels:['none','iron','sulfur','copper','crystal']} ]},
  { id:'LIGHT', name:'Light (stat)', vis:0, features:[
    {k:'need', levels:['shade','partial','bright','blazing']},
    {k:'tolerance', levels:['narrow','medium','wide']} ]},
];
const LOC = Object.fromEntries(LOCI.map(L => [L.id, L]));

// =====================================================================
//  Hashing (deterministic, keyed: no shared RNG streams between loci)
// =====================================================================
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
const h01 = s => cyrb53(s) / 9007199254740992;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

// =====================================================================
//  Allele <-> feature levels (fixed per-locus permutation + mixed radix)
// =====================================================================
function gcd(a, b) { while (b) [a, b] = [b, a % b]; return a; }
function modInv(a, m) {
  let [or, r] = [a, m], [os, s] = [1, 0];
  while (r) { const q = Math.floor(or / r); [or, r] = [r, or - q * r]; [os, s] = [s, os - q * s]; }
  return ((os % m) + m) % m;
}
for (const L of LOCI) {
  L.radix = L.features.map(f => f.levels.length);
  L.N = L.radix.reduce((a, b) => a * b, 1);
  let a = 1 + Math.floor(h01('perm-a|' + L.id) * (L.N - 1));
  while (gcd(a, L.N) !== 1) a = (a % L.N) + 1;
  L.pa = a; L.pb = Math.floor(h01('perm-b|' + L.id) * L.N); L.pinv = modInv(a, L.N);
}
function decode(L, allele) {
  let x = (L.pa * allele + L.pb) % L.N;
  const out = [];
  for (const r of L.radix) { out.push(x % r); x = Math.floor(x / r); }
  return out;
}
function encode(L, levels) {
  let x = 0, m = 1;
  L.radix.forEach((r, i) => { x += levels[i] * m; m *= r; });
  return (((x - L.pb) % L.N + L.N) % L.N * L.pinv) % L.N;
}
function describeAllele(L, allele) {
  const lv = decode(L, allele);
  return L.features.map((f, i) => `${f.k}: ${f.levels[lv[i]]}`).join(', ');
}

// Genome codes
const randomGenome = () => Object.fromEntries(LOCI.map(L => [L.id, Math.floor(Math.random() * L.N)]));
const randomInd = () => Math.floor(Math.random() * 46656);
const genomeToStr = (g, ind) => LOCI.map(L => g[L.id].toString(36)).join('-') + '#' + ind.toString(36);
function strToGenome(s) {
  const [gs, is] = s.trim().split('#');
  const parts = gs.split('-');
  if (parts.length !== LOCI.length) throw new Error(`expected ${LOCI.length} genes`);
  const g = {};
  LOCI.forEach((L, i) => {
    const v = parseInt(parts[i], 36);
    if (!(v >= 0 && v < L.N)) throw new Error(`bad gene ${L.id}`);
    g[L.id] = v;
  });
  return { genome: g, ind: is ? parseInt(is, 36) || 0 : 0 };
}

// =====================================================================
//  Expression: level + allele flavour (±0.25) + individual noise (±0.10)
// =====================================================================
// Level + allele flavour of one feature, without individual noise: the same for every
// plant carrying this allele. Cultivation uses it for exact need optima.
function alleleValue(genome, id, k) {
  const L = LOC[id], al = genome[id], i = L.features.findIndex(f => f.k === k);
  return decode(L, al)[i] + (h01(`fl|${L.id}|${al}|${k}`) * 2 - 1) * 0.25;
}
function express(genome, ind) {
  const loc = {};
  for (const L of LOCI) {
    const al = genome[L.id], lv = decode(L, al), l = {}, c = {};
    L.features.forEach((f, i) => {
      l[f.k] = lv[i];
      c[f.k] = lv[i]
        + (h01(`fl|${L.id}|${al}|${f.k}`) * 2 - 1) * 0.25
        + (h01(`in|${ind}|${L.id}|${f.k}`) * 2 - 1) * 0.10;
    });
    loc[L.id] = { al, l, c };
  }
  const E = {
    lv: (L, k) => loc[L].l[k],
    fl: (L, k) => loc[L].c[k] - loc[L].l[k],              // in [-0.35, 0.35]
    val: (L, k, arr) => {
      const c = clamp(loc[L].c[k], 0, arr.length - 1);
      const i = Math.min(arr.length - 2, Math.floor(c));
      return arr.length === 1 ? arr[0] : lerp(arr[i], arr[i + 1], c - i);
    },
    ra: (L, key) => h01(`ra|${L}|${loc[L].al}|${key}`),  // allele-keyed random
    ri: (L, key) => h01(`ri|${ind}|${L}|${key}`),        // individual-keyed random
  };
  E.rj = (L, key, a, i) => (E.ra(L, key) * 2 - 1) * a + (E.ri(L, key) * 2 - 1) * i;
  E.ij = (L, key) => E.ri(L, key) * 2 - 1;               // individual-only jitter in [-1, 1]
  return E;
}

// =====================================================================
//  Build: genome -> skeleton (pure data)
// =====================================================================
function buildPlant(genome, ind, growth, skeletonOnly = false) {
  const E = express(genome, ind);
  // Growth 0 = a seed in the soil. The seed germinates over the first SEED_END of the
  // slider; after that g runs 0..1 over the plant's own growth (so 1 is unchanged).
  const raw = clamp(growth, 0, 1), g = clamp((raw - SEED_END) / (1 - SEED_END), 0, 1);
  const T = FORM_TYPES[E.lv('FORM', 'type')];
  const P = { E, T, growth: g, stems: [], baseLeaves: [], bulb: null, fit: 1, nStems: 0 };
  // The seed stays visible (half buried) until the sprout is established.
  if (raw < SEED_END * 2.5) P.seed = {
    r: 1.6 + 0.25 * E.lv('SIZE', 'height'),               // bigger plants, bigger seeds
    ang: E.ij('FORM', 'seed') * 0.6,
  };

  const height = E.val('SIZE', 'height', [30, 48, 66, 86, 108]);
  P.spread = E.val('SIZE', 'spread', [0.55, 1, 1.6]);
  const gStem = 1 - Math.pow(1 - g, 2);                        // 0 at germination
  const gW = 0.25 + 0.75 * smooth(Math.min(1, g * 2));          // sprouts start thin

  // Plants never move on their own: MOTION only shapes how they react to touch.
  P.motion = {
    k: E.val('MOTION', 'stiffness', [260, 130, 70, 36]),   // spring constant (natural freq ~ sqrt(k))
    zeta: E.val('MOTION', 'bounce', [0.9, 0.45, 0.22]),     // damping ratio: low = springy
    leafK: E.val('MOTION', 'leaves', [260, 110, 40]),
  };

  // Stem profile: base width, tip/base ratio, mid bulge. Merged into one feature so
  // every level has its own silhouette (a taper on a hair-thin stem is invisible).
  const prof = E.lv('STEM', 'profile'), pf = 1 + E.fl('STEM', 'profile') * 0.3;
  let [w0, ratio, bulge] = [[1.25,1,0],[2,0.9,0],[3.8,0.3,0],[3,0.85,0],[1.6,1,2.6],[4.6,0.8,0],[6.2,0.22,1.6],[1.6,2.8,0]][prof];
  w0 = Math.max(1.25, w0 * pf);
  if (T === 'column') w0 *= 2.6;
  w0 *= gW; bulge *= gW;
  P.taper = Math.min(1, ratio);
  P.texture = E.lv('STEM', 'texture');

  const counts = { rosette:[4,6,9], tentacle:[3,5,8], bulb:[2,4,7] }[T] || [1,3,5];
  const n = counts[E.lv('FORM', 'stems')];
  const spreadAng = ({ rosette:1.25, tentacle:0.75, bulb:0.85, arch:0.5 }[T] || 0.35) * P.spread;
  const len0 = height * ({ rosette:0.6, bulb:0.62, spiral:0.85, arch:0.85 }[T] || 1);

  // Scale branch counts down uniformly if the full tree would exceed the stem budget.
  P.branchScale = 1;
  if (E.lv('BRANCH', 'count') > 0) {
    const n0 = E.val('BRANCH', 'count', [0, 2, 4, 6, 9]), per = [1, 2, 3][E.lv('BRANCH', 'pattern')];
    const maxDepth = (E.lv('BRANCH', 'depth') === 0 ? 1 : 2) + (T === 'tree' ? 1 : 0);
    const est = sc => {
      let total = n, layer = n;
      for (let d = 0; d < maxDepth; d++) {
        let b = Math.round(n0 * sc * Math.pow(0.55, d));
        if (T === 'tree' && d === 0) b = Math.max(b, 3);
        layer *= Math.max(1, Math.round(b / per)) * per * (b >= 1 ? 1 : 0);
        total += layer;
      }
      return total;
    };
    while (P.branchScale > 0.2 && est(P.branchScale) > STEM_BUDGET) P.branchScale *= 0.85;
  }

  let originY = BASE_Y;
  if (T === 'bulb' && g > 0) {
    const r = (height * 0.15 + 3) * (0.15 + 0.85 * g);
    P.bulb = { r, ry: r * 0.85 };
    originY = BASE_Y - r * 0.85 * 1.75;
  }

  for (let j = 0; j < (g > 0 ? n : 0); j++) {                  // nothing above ground yet at g = 0
    const f = n === 1 ? 0 : (j / (n - 1)) * 2 - 1;
    const ang = f * spreadAng + E.rj('FORM', 'sa' + j, 0.12, 0.14);
    const len = len0 * (1 - Math.abs(f) * 0.35) * (1 + E.rj('FORM', 'sl' + j, 0.1, 0.12));
    const side = f === 0 ? (E.ra('FORM', 'side') < 0.5 ? -1 : 1) : Math.sign(f);
    const ox = CX + f * (P.bulb ? P.bulb.r * 0.55 : Math.min(5, n * 0.7));
    P.stems.push(makeStem(E, P, {
      depth: 0, path: 's' + j, ang, len: len * gStem, w0, w1: w0 * ratio, bulge, side, ox, oy: originY, t: 0,
    }));
  }

  P.all = [];
  const walk = st => { P.all.push(st); st.children.forEach(walk); };
  P.stems.forEach(walk);

  addFoliage(E, P);
  // Flowers and fruit are planned on the fully grown plant and reused at every growth
  // stage, so they stay on the same stem while the growth slider moves.
  if (!skeletonOnly) {
    const ref = g < 1 ? fullGrownPlan(genome, ind) : null;
    // the single flower must sit on a stem that is already a tip when flowering starts
    if (!ref && E.lv('FLOWER', 'count') === 1) {
      const O = buildPlant(genome, ind, SEED_END + 0.552 * (1 - SEED_END), true);
      P.onsetTips = new Set(terminalStems(O).map(st => st.path));
    }
    addFlowers(E, P, ref);
    addFruits(E, P, ref);
  }
  fitPlant(P);
  initPhysics(P);
  return P;
}

function makeStem(E, P, o) {
  const st = { ...o, children: [], leaves: [], flowers: [], fruits: [] };
  st.segs = Math.max(3, Math.min(40, Math.round(st.len / 2.5)));
  st.dl = st.len / st.segs;
  st.curv = curvature(E, P, st);
  addBranches(E, P, st);
  return st;
}

// Per-segment bend, as the difference of an angle profile theta(s).
function curvature(E, P, st) {
  const T = P.T, sd = st.side, curl = E.lv('FORM', 'curl');
  const ph = E.ri('FORM', 'ph' + st.path) * TAU;   // wave phase is per individual: siblings wiggle differently
  const mag = 1 + E.fl('FORM', 'curl');
  // Individual gesture: every stem grows a little crooked in its own way (a slight
  // lean plus a soft S), small enough that 'straight' never reads as 'lean'.
  const gL = E.ij('FORM', 'gl' + st.path) * 0.2, gS = E.ij('FORM', 'gs' + st.path) * 0.14;
  const prof = s => {
    let a = gL * s + gS * Math.sin(TAU * s);
    if (curl === 1) a += sd * 0.6 * mag * s;
    if (curl === 2) a += 0.34 * mag * Math.sin(s * TAU * 1.5 + ph);
    if (curl === 3) a += sd * 2.1 * mag * Math.pow(s, 4);
    if (T === 'arch') a += sd * 1.9 * Math.pow(s, 1.5);
    if (T === 'spiral') a += sd * (st.depth === 0 ? 7.5 : 4) * Math.pow(s, 3.2);
    if (T === 'tentacle') a += 0.55 * Math.sin(s * TAU * 2.2 + ph) + sd * 0.4 * s;
    if (T === 'rosette') a += sd * 0.5 * s;
    if (T === 'column' && st.depth > 0) a += -st.ang * 0.95 * smooth(Math.min(1, s / 0.4));
    return a;
  };
  const wob = E.val('STEM', 'wobble', [0, 0.07, 0.2]);
  const d = new Float32Array(st.segs);
  for (let i = 0; i < st.segs; i++) {
    d[i] = prof((i + 1) / st.segs) - prof(i / st.segs)
         + (wob ? E.ij('STEM', 'wb' + st.path + '.' + i) * wob : 0);
  }
  return d;
}

function addBranches(E, P, st) {
  const cntLv = E.lv('BRANCH', 'count');
  if (cntLv === 0) return;
  const maxDepth = (E.lv('BRANCH', 'depth') === 0 ? 1 : 2) + (P.T === 'tree' ? 1 : 0);
  if (st.depth >= maxDepth || st.len < 8 || P.nStems >= STEM_BUDGET) return;
  let n = E.val('BRANCH', 'count', [0, 2, 4, 6, 9]) * P.branchScale;
  if (P.T === 'tree' && st.depth === 0) n = Math.max(n, 3);
  n = Math.round(n * Math.pow(0.55, st.depth));
  if (n < 1) return;

  const per = [1, 2, 3][E.lv('BRANCH', 'pattern')];
  const nodes = Math.max(1, Math.round(n / per));
  const [ta, tb] = [[0.12, 0.5], [0.18, 0.9], [0.5, 0.95]][E.lv('BRANCH', 'where')];
  const A = E.val('BRANCH', 'angle', [0.35, 0.65, 1.0, 1.4, 1.95]);
  const curveLv = E.lv('BRANCH', 'angleCurve');
  let side = E.ri('BRANCH', 's0' + st.path) < 0.5 ? -1 : 1;   // which side the first branch grows on varies per plant

  for (let i = 0; i < nodes; i++) {
    const t = clamp(ta + (tb - ta) * (nodes === 1 ? 0.5 : i / (nodes - 1))
                    + E.rj('BRANCH', 't' + st.path + i, 0.04, 0.05), 0.05, 0.97);
    const thr = 0.15 + 0.15 * st.depth + t * 0.35;      // growth threshold for this branch
    if (P.growth < thr) { side = -side; continue; }
    const gc = clamp((P.growth - thr) / (1 - thr) * 1.3, 0.1, 1);
    const a = A * (curveLv === 0 ? 1 : curveLv === 1 ? 1.45 - 0.9 * t : 0.55 + 0.9 * t);
    const sides = per === 1 ? [side] : per === 2 ? [-1, 1] : [-1, 1, 0];
    for (const sd of sides) {
      const key = st.path + '.' + i + (sd < 0 ? 'L' : sd > 0 ? 'R' : 'C');
      let len = st.len * (0.62 - 0.3 * t) * (sd === 0 ? 0.5 : 1)
              * Math.sqrt(P.spread) * (1 + E.rj('BRANCH', 'l' + key, 0.12, 0.16));
      if (E.ri('BRANCH', 'k' + key) < 0.12) len *= 0.4 + 0.25 * E.ri('BRANCH', 'kk' + key);   // now and then a stunted branch
      let ang = sd === 0 ? E.rj('BRANCH', 'a' + key, 0.15, 0.14)
                         : sd * (a + E.rj('BRANCH', 'a' + key, 0.12, 0.16));
      if (P.T === 'column') { ang = (sd || 1) * (1.5 + E.rj('BRANCH', 'a' + key, 0.1, 0.04)); len *= 0.7; }
      const wAt = stemW(st, t);
      const cw0 = Math.max(1.25, wAt * (P.T === 'column' ? 0.8 : 0.7));
      const child = makeStem(E, P, {
        depth: st.depth + 1, path: key, ang, len: len * gc, thr,
        w0: cw0, w1: Math.max(1.25, cw0 * P.taper), bulge: 0, side: sd || side, t,
      });
      if (child.len >= 2 && P.nStems < STEM_BUDGET) { st.children.push(child); P.nStems++; }
    }
    side = -side;
  }
}

function addFoliage(E, P) {
  // Leaf shape (LEAF locus)
  const lobes = 3 + Math.floor(E.ra('LEAF', 'lobes') * 2.99);
  P.leaf = {
    shape: E.lv('LEAF', 'shape'),
    asp: E.val('LEAF', 'aspect', [0.6, 1, 1.45]),
    pattern: [1, 2, 4][E.lv('LEAF', 'pattern')],    // midrib, holes, spots (solid removed; serrated is now the 'edge' feature)
    serrated: E.lv('LEAF', 'edge') === 1,
    pscale: E.val('LEAF', 'patternSize', [0.3, 0.5, 0.8, 1.25]),
    lobes, teeth: 5 + Math.floor(E.ra('LEAF', 'teeth') * 4),
    spots: Array.from({ length: 4 + Math.floor(E.ra('LEAF', 'ns') * 4) },
      (_, i) => [0.2 + 0.65 * E.ra('LEAF', 'sx' + i), E.ra('LEAF', 'sy' + i) * 2 - 1]),
  };
  const sizeLv = E.lv('FOLIAGE', 'size');
  P.leafSize = 0;
  if (sizeLv === 0) return;
  const size = E.val('FOLIAGE', 'size', [0, 7, 10, 15]) * clamp(P.growth * 1.4, 0, 1);   // leaves unfold from nothing
  P.leafSize = size;
  const where = E.lv('FOLIAGE', 'where'), dens = E.lv('FOLIAGE', 'density');
  const angA = E.val('FOLIAGE', 'angle', [0.45, 1.1, 2.0]);
  const pet = E.lv('FOLIAGE', 'stalk') ? 3 : 0;
  const add = (arr, t, side, ang, key, mul = 1) => arr.push({
    t, side, ang, pet, key, size: size * mul * (1 + E.rj('FOLIAGE', 'z' + key, 0.1, 0.14)),
    depth: E.ri('FOLIAGE', 'zo' + key),               // stacking order, different for every individual
    sh: shadeIdx(E.ri('FOLIAGE', 'br' + key)),         // brightness step (see LEAF_SHADE_STEPS)
  });

  if (where === 2) {                                  // base rosette of leaves
    const c = [3, 5, 8][dens], fan = 0.35 + angA * 0.65;   // angle gene sets how far the fan opens
    for (let i = 0; i < c; i++) {
      const f = c === 1 ? 0 : (i / (c - 1)) * 2 - 1;
      add(P.baseLeaves, 0, f < 0 ? -1 : 1, f * fan + E.rj('FOLIAGE', 'b' + i, 0.08, 0.12), 'b' + i, 1.35);
    }
    return;
  }
  for (const st of P.all) {
    if (st.len < 3) continue;
    if (where === 0) {                                // along stems
      const sp = [12, 8, 5.5][dens] * Math.max(0.8, size / 9);   // big leaves spaced wider so they don't merge into a blob
      let k = 0;
      const s0 = E.ri('FOLIAGE', 'p0' + st.path) < 0.5 ? 1 : 0;
      for (let d = st.len * 0.15 + E.ri('FOLIAGE', 'd0' + st.path) * sp * 0.5; d < st.len * 0.97; k++) {
        const side = (k + s0) % 2 ? 1 : -1, key = st.path + 'a' + k;
        if (E.ri('FOLIAGE', 'm' + key) > 0.08)          // the odd leaf is missing
          add(st.leaves, d / st.len, side, side * (angA + E.rj('FOLIAGE', 'g' + key, 0.15, 0.18)), key);
        d += sp * (1 + E.ij('FOLIAGE', 'sp' + key) * 0.25);
      }
    } else if (where === 1) {                         // tufts at tips
      if (st.children.length && st.depth > 0) continue;
      const c = [2, 3, 5][dens];
      for (let i = 0; i < c; i++) {
        const f = (i / (c - 1)) * 2 - 1, key = st.path + 't' + i;
        add(st.leaves, 1, f < 0 ? -1 : 1, f * (0.5 + angA * 0.45) + E.rj('FOLIAGE', 'g' + key, 0.1, 0.15), key);
      }
    } else {                                          // at nodes (branch points) + tips
      const spots = st.children.map(c => c.t).concat([1]);
      spots.forEach((t, i) => {
        const sides = dens === 0 ? [i % 2 ? 1 : -1] : dens === 1 ? [-1, 1] : [-1, 1, 0];
        for (const sd of sides) {
          const key = st.path + 'n' + i + sd;
          add(st.leaves, t, sd || 1, (sd ? sd * angA : 0) + E.ij('FOLIAGE', 'g' + key) * 0.15, key, sd ? 1 : 0.7);
        }
      });
    }
  }
}

const planCache = new Map();
function fullGrownPlan(genome, ind) {
  const key = genomeToStr(genome, ind);
  if (!planCache.has(key)) {
    if (planCache.size > 300) planCache.clear();
    const F = buildPlant(genome, ind, 1);
    planCache.set(key, { flowers: F.flowerPlan || [], fruits: F.fruitPlan || [] });
  }
  return planCache.get(key);
}
// Put planned organs on the stems that exist at this growth stage. `fallback` moves an
// organ whose stem hasn't grown yet onto its nearest existing ancestor.
function placePlan(P, plan, field, fallback) {
  const byPath = new Map(P.all.map(st => [st.path, st]));
  for (const [path, o] of plan) {
    let p = path;
    if (fallback) while (!byPath.has(p) && p.includes('.')) p = p.slice(0, p.lastIndexOf('.'));
    const st = byPath.get(p);
    if (st) st[field].push({ ...o, t: p === path ? o.t : 1 });
  }
}
function terminalStems(P) { return P.all.filter(s => s.depth === 0 || s.children.length === 0); }

function addFlowers(E, P, ref) {
  const cnt = E.lv('FLOWER', 'count');
  if (cnt === 0 || P.growth < 0.55) return;
  const gs = clamp((P.growth - 0.55) / 0.25, 0, 1);
  P.flower = {
    n: [3, 4, 5, 6, 8][E.lv('FLOWER', 'petals')],
    shape: E.lv('FLOWER', 'shape'),
    r: E.val('FLOWER', 'size', [3.4, 4.6, 6.2]) * (0.4 + 0.6 * gs),
    color: COLORS[E.lv('FLOWER', 'color')][1],
    rot: E.ra('FLOWER', 'rot') * TAU,
  };
  P.flower.shades = shadesOf(P.flower.color);
  const fl = (t, side, key) => ({ t, side, rot: E.ij('FLOWER', 'r' + key) * 0.5,
                                  s: 0.85 + 0.25 * E.ri('FLOWER', 's' + key),     // each bloom a bit different
                                  sh: shadeIdx(E.ri('FLOWER', 'b' + key)) });     // ...in size and brightness
  if (ref) { placePlan(P, ref.flowers, 'flowers', cnt === 1); return; }
  P.flowerPlan = [];
  const put = (st, f) => { st.flowers.push(f); P.flowerPlan.push([st.path, f]); };
  // Choices are keyed on each stem's path (stable as the plant grows), never on its
  // index in a list that changes with growth, so flowers don't jump around on the slider.
  const score = st => E.ri('FLOWER', 'tip' + st.path);
  if (cnt === 1) {                                 // single flower: on a tip chosen per individual
    // only stems that already exist when the plant starts flowering (growth 0.55),
    // and that are tips at that point
    const early = P.all.filter(st => P.onsetTips.has(st.path));
    const long = early.filter(st => st.len >= 6), pool = long.length ? long : early;
    put(pool.reduce((a, b) => score(b) > score(a) ? b : a), fl(1, 0, 'one'));
    return;
  }
  const tips = terminalStems(P).sort((a, b) => score(a) - score(b));
  tips.slice(0, 16).forEach(st => put(st, fl(1, 0, st.path)));   // at most 16 tip flowers
  if (cnt === 3) {
    for (const st of P.all) {
      if (st.depth > 1 || st.len < 10) continue;
      let k = 0;
      const s0 = E.ri('FLOWER', 'sd' + st.path) < 0.5 ? 1 : 0;
      for (let d = st.len * 0.35; d < st.len * 0.88 && k < 2; d += 16, k++) {
        const key = st.path + 'x' + k, t = clamp(d / st.len + E.ij('FLOWER', 't' + key) * 0.07, 0.2, 0.92);
        put(st, fl(t, (k + s0) % 2 ? 1 : -1, key));
      }
    }
  }
}

function addFruits(E, P, ref) {
  const cnt = E.lv('FRUIT', 'count');
  if (cnt === 0 || P.growth < 0.8) return;
  const gs = clamp((P.growth - 0.8) / 0.15, 0, 1);
  P.fruit = {
    shape: E.lv('FRUIT', 'shape'),
    r: E.val('FRUIT', 'size', [2.7, 3.7, 4.9]) * (0.5 + 0.5 * gs),
    hang: E.lv('FRUIT', 'hang'),
    color: COLORS[E.lv('FRUIT', 'color')][1],
  };
  P.fruit.shades = shadesOf(P.fruit.color);
  if (ref) { placePlan(P, ref.fruits, 'fruits', false); return; }
  P.fruitPlan = [];
  const put = (st, f) => { st.fruits.push(f); P.fruitPlan.push([st.path, f]); };
  // Main stem for the single/few-fruit layouts: chosen per individual, not always the leftmost.
  const fscore = key => E.ri('FRUIT', 'pick' + key);                // keyed on paths: stable while growing
  const main = P.stems.reduce((a, b) => fscore(b.path) > fscore(a.path) ? b : a);
  const fr = (t, side, key) => ({ t: clamp(t + E.ij('FRUIT', 't' + key) * 0.06, 0.15, 0.97), side,
                                  s: 0.88 + 0.22 * E.ri('FRUIT', 's' + key),
                                  sh: shadeIdx(E.ri('FRUIT', 'b' + key)) });
  if (cnt === 1) { put(main, fr(0.72, E.ri('FRUIT', 'side') < 0.5 ? -1 : 1, 'one')); return; }
  if (cnt === 2) {
    const spots = [];
    // branch points that exist from fruiting onwards (growth 0.8), picked per individual
    for (const st of P.all) for (const c of st.children) if (c.thr <= 0.8) spots.push([st, c.t, c.side, c.path]);
    spots.sort((a, b) => fscore(a[3]) - fscore(b[3]));
    let k = 0;
    while (spots.length < 3) spots.push([main, [0.45, 0.65, 0.8][k], k++ % 2 ? 1 : -1]);
    spots.slice(0, 3).forEach(([st, t, side], i) => put(st, fr(t, -side || 1, st.path + i)));
    return;
  }
  let total = 0;
  // Visit stems in a per-individual order, so the 12-fruit cap doesn't always fill the left side first.
  const order = P.all.filter(st => st.depth <= 1).map(st => [E.ri('FRUIT', 'o' + st.path), st]).sort((x, y) => x[0] - y[0]);
  for (const [, st] of order) {
    let k = 0;
    const s0 = E.ri('FRUIT', 'sd' + st.path) < 0.5 ? 1 : 0;
    for (let d = st.len * 0.3; d < st.len * 0.95 && total < 12; d += 14, k++, total++)
      put(st, fr(d / st.len, (k + s0) % 2 ? 1 : -1, st.path + 'm' + k));
  }
}

// Uniformly scale down plants that would leave the buffer (bounded size).
function fitPlant(P) {
  P.fit = 1;
  poseAll(P);
  let maxDx = 1, minY = BASE_Y, maxY = BASE_Y;
  for (const st of P.all) for (const p of st.pts) { maxDx = Math.max(maxDx, Math.abs(p[0] - CX)); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const m = Math.max(P.leafSize * 1.1, P.flower ? P.flower.r : 0, P.fruit ? P.fruit.r * 2 + 4 : 0, 2);
  P.fit = Math.min(1, (CX - 2) / (maxDx + m), (BASE_Y - 2) / (BASE_Y - minY + m),
                   maxY > BASE_Y ? (H - 2 - BASE_Y) / (maxY - BASE_Y + m) : 1);   // drooping below ground
}

// =====================================================================
//  Pose: accumulate per-segment bends (+ touch offsets)
// =====================================================================
function poseStem(P, st, x, y, aParent) {
  let a = aParent + st.ang;
  const pts = [[x, y, a]];
  // Slump (stress): extra bend towards the ground, growing towards the tip. Each stem sags to
  // the side it already leans to; thick stems sag less. Stops once a stem points down.
  const sag = P.slump ? P.slump * SLUMP_MAX / st.segs : 0;
  const sagDir = sag ? (Math.sign(Math.sin(a)) || st.side || 1) : 0;
  for (let i = 0; i < st.segs; i++) {
    a += st.curv[i] + (st.off ? st.off[i] : 0);
    if (sag && sagDir * a < 2.8) a += sagDir * sag * 2 * (i + 0.5) / st.segs / (1 + 0.15 * stemW(st, (i + 0.5) / st.segs));
    x += Math.sin(a) * st.dl * P.fit; y -= Math.cos(a) * st.dl * P.fit;
    pts.push([x, y, a]);
  }
  st.pts = pts;
  for (const c of st.children) { const p = ptAt(st, c.t); poseStem(P, c, p[0], p[1], p[2]); }
}
function poseAll(P) {
  for (const st of P.stems) poseStem(P, st, CX + (st.ox - CX) * P.fit, BASE_Y + (st.oy - BASE_Y) * P.fit, 0);
}
const stemW = (st, s) => lerp(st.w0, st.w1, s) + (st.bulge || 0) * Math.sin(Math.PI * s);
function ptAt(st, t) {
  const f = clamp(t, 0, 1) * st.segs, i = Math.min(st.segs - 1, Math.floor(f)), r = f - i;
  const a = st.pts[i], b = st.pts[i + 1];
  return [lerp(a[0], b[0], r), lerp(a[1], b[1], r), lerp(a[2], b[2], r), stemW(st, t)];
}
const baseLeafPt = P => [CX, P.bulb ? BASE_Y - P.bulb.ry * P.fit : BASE_Y - 1, 0];
const fruitLen = P => 2 + P.fruit.r * 1.9;

// =====================================================================
//  Stress: how the environment shows on a plant (never a gene).
//  - happiness -> slump: stems and leaves sag towards the ground (reversible)
//  - health    -> leaves fall (oldest, lowest first) and lie on the ground, and dieback:
//                 dying parts are drawn as a black/white checkerboard, from the tips inward
//  Dying parts are drawn in DIE_COL; renderPlant turns that colour into the checkerboard.
// =====================================================================
const DIE_COL = '#ff00ff';
const SLUMP_MAX = 1.7;        // radians of extra bend along a thin stem at full slump
const DIE_FROM = 0.7;         // dieback starts below this health
// Share of flowers / fruit shown: none at this health, all at 100 %. Each organ has its own fixed
// threshold (individual-keyed), so the same ones disappear first and come back last.
const FLOWER_MIN = 0.75, FRUIT_MIN = 0.9;
// Bloom (0-1): flowers and fruit growing back after a harvest. Flowers return over the first
// part, fruit over the rest; the same per-organ thresholds decide the order.
const BLOOM_SPLIT = 0.5;
function organShown(P, o, st, locus, min) {
  const health = P.health ?? 1, bloom = P.bloom ?? 1;
  if (health >= 1 && bloom >= 1) return true;
  const list = locus === 'FLOWER' ? st.flowers : st.fruits;
  o.keep ??= P.E.ri(locus, 'keep' + st.path + '.' + list.indexOf(o));
  const byBloom = locus === 'FLOWER' ? bloom / BLOOM_SPLIT : (bloom - BLOOM_SPLIT) / (1 - BLOOM_SPLIT);
  return o.keep < Math.min((health - min) / (1 - min), byBloom);
}
// bloom: see organShown (1 = all flowers and fruit present).
function setStress(P, happy = 1, health = 1, bloom = 1) {
  if (!P.dropReady) {                         // once per built plant: who falls when, and where
    P.slump = 0;
    const list = [];
    atRest(P, () => {
      for (const lf of P.baseLeaves) { const p = baseLeafPt(P); list.push([lf, null, p]); }
      for (const st of P.all) for (const lf of st.leaves) list.push([lf, st, ptAt(st, lf.t)]);
    });
    list.sort((a, b) => b[2][1] - a[2][1]);   // lowest (oldest) first
    list.forEach(([lf, st, p], i) => {
      const rank = list.length > 1 ? i / (list.length - 1) : 0, key = lf.key || 'b';
      lf.host = st;
      lf.dropAt = 0.9 - 0.8 * (0.65 * rank + 0.35 * P.E.ri('FOLIAGE', 'drop' + key));
      // where it lands: on the ground below where it grew, a little to its side, lying flat
      const side = lf.side || 1, L = lf.size * 0.9 + lf.pet;
      let x = p[0] + side * (1 + 4 * P.E.ri('FOLIAGE', 'fx' + key));
      x = side > 0 ? Math.min(x, W - 2 - L) : Math.max(x, 2 + L);
      lf.fall = { x, y: BASE_Y - lf.size * 0.2 * P.leaf.asp,
                  a: side * (Math.PI / 2 + (P.E.ri('FOLIAGE', 'fa' + key) - 0.5) * 0.4) };
    });
    P.dropReady = true;
  }
  P.slump = smooth(clamp((0.8 - happy) / 0.6, 0, 1));    // none while thriving, full at 20 %
  P.health = health;
  P.bloom = bloom;
  P.die = clamp((DIE_FROM - health) / DIE_FROM, 0, 1);
  P.zPlain = P.zMix = undefined;              // stacking caches depend on the pose
}
// A stem part dies back from the tip; branches (deeper stems) die faster.
const segDead = (P, st, s) => P.die > 0 && s > 1 - P.die * (1 + 0.6 * st.depth);
const leafFallen = (P, lf) => P.health < lf.dropAt;
const leafDying = (P, lf) => P.health < lf.dropAt + 0.15 || (lf.host && segDead(P, lf.host, lf.t));
// Slumped leaves turn towards the ground.
function leafDroop(P, a, side) {
  if (!P.slump) return a;
  const n = Math.atan2(Math.sin(a), Math.cos(a)), dir = Math.sign(n) || side || 1;
  return a + dir * Math.min(P.slump * 0.9, Math.max(0, Math.PI - Math.abs(n)));
}

// =====================================================================
//  Touch physics. Plants are still until touched. Every stem segment, leaf
//  and hanging fruit is a damped angular spring. The cursor pushes them,
//  and the MOTION gene sets how stiff / springy they are.
// =====================================================================
function initPhysics(P) {
  for (const st of P.all) {
    st.off = new Float32Array(st.segs); st.vel = new Float32Array(st.segs); st.k = new Float32Array(st.segs);
    for (let i = 0; i < st.segs; i++) {
      const w = stemW(st, (i + 0.5) / st.segs);
      st.k[i] = P.motion.k * (0.4 + 0.2 * Math.pow(w, 1.5));      // thick stems are stiffer
    }
  }
  const resetL = lf => { lf.o = 0; lf.v = 0; lf.pa = undefined; };
  P.baseLeaves.forEach(resetL);
  for (const st of P.all) { st.leaves.forEach(resetL); st.fruits.forEach(fr => { fr.o = 0; fr.v = 0; fr.px = undefined; }); }
  P.awake = false; P.ptr = null;
}
function eachLeaf(P, fn) {
  for (const lf of P.baseLeaves) fn(lf, baseLeafPt(P));
  for (const st of P.all) for (const lf of st.leaves) fn(lf, ptAt(st, lf.t));
}
// Leaves back to front. Sorted once per plant (cached), so drawing costs nothing extra.
const BACK_LEAVES = 0.3;   // share of leaves (the deepest ones) that grow behind the stems
function eachLeafByDepth(P, fn, back) {
  if (!P.leafOrder) {
    P.leafOrder = [];
    for (const lf of P.baseLeaves) P.leafOrder.push([lf, null]);
    for (const st of P.all) for (const lf of st.leaves) P.leafOrder.push([lf, st]);
    P.leafOrder.sort((a, b) => a[0].depth - b[0].depth);
  }
  for (const [lf, st] of P.leafOrder) {
    if ((lf.depth < BACK_LEAVES) !== back) continue;
    fn(lf, st ? ptAt(st, lf.t) : baseLeafPt(P));
  }
}
function eachHangingFruit(P, fn) {
  if (!P.fruit || !P.fruit.hang) return;
  for (const st of P.all) for (const fr of st.fruits) fn(fr, ptAt(st, fr.t));
}

// Cursor -> impulses. dt is the frame time; the cursor velocity is what "brushes".
function interact(P, dt) {
  const ptr = P.ptr;
  if (ptr.px === undefined) { ptr.px = ptr.x; ptr.py = ptr.y; }
  const vx = clamp((ptr.x - ptr.px) / dt, -900, 900), vy = clamp((ptr.y - ptr.py) / dt, -900, 900);
  ptr.px = ptr.x; ptr.py = ptr.y;
  const press = dt * 60;                                     // frame-rate independent "push out of the way"
  poseAll(P);
  const soft = Math.sqrt(110 / P.motion.k);
  // stems: push the segments below the contact point
  for (const st of P.all) {
    for (let i = 1; i <= st.segs; i++) {
      const p = st.pts[i], dx = p[0] - ptr.x, dy = p[1] - ptr.y;
      const R = stemW(st, i / st.segs) / 2 + 4, d = Math.hypot(dx, dy);
      if (d >= R) continue;
      const f = 1 - d / R, nx = Math.cos(p[2]), ny = Math.sin(p[2]);
      const arm = Math.max(3, i * st.dl * P.fit);
      const side = Math.sign(dx * nx + dy * ny) || 1;
      const dw = ((vx * nx + vy * ny) * 0.12 * f + side * f * f * 1.5 * press) / arm * soft;
      for (let j = 0; j < i; j++) st.vel[j] += dw / i;
    }
  }
  // leaves
  const leafSoft = Math.sqrt(110 / P.motion.leafK);
  eachLeaf(P, (lf, p) => {
    const a = p[2] + lf.ang + lf.o, reach = lf.pet + lf.size * 0.55;
    const cx = p[0] + Math.sin(a) * reach, cy = p[1] - Math.cos(a) * reach;
    const dx = cx - ptr.x, dy = cy - ptr.y, R = lf.size * 0.5 + 3, d = Math.hypot(dx, dy);
    if (d >= R) return;
    const f = 1 - d / R, nx = Math.cos(a), ny = Math.sin(a);
    const side = Math.sign(dx * nx + dy * ny) || 1;
    lf.v += ((vx * nx + vy * ny) * 0.35 * f + side * f * f * 4 * press) / Math.max(3, reach) * leafSoft;
  });
  // hanging fruit (pendulum)
  eachHangingFruit(P, (fr, p) => {
    const L = fruitLen(P), cx = p[0] - Math.sin(fr.o) * L, cy = p[1] + Math.cos(fr.o) * L;
    const dx = cx - ptr.x, dy = cy - ptr.y, R = P.fruit.r + 3, d = Math.hypot(dx, dy);
    if (d >= R) return;
    const f = 1 - d / R, tx = -Math.cos(fr.o), ty = -Math.sin(fr.o);   // direction of increasing angle
    const side = Math.sign(dx * tx + dy * ty) || 1;
    fr.v += ((vx * tx + vy * ty) * 0.35 * f + side * f * f * 4 * press) / L;
  });
}

function stepPhysics(P, h) {
  const M = P.motion;
  for (const st of P.all) {
    const lim = 0.7 / st.segs;                               // a whole stem bends at most ~40 degrees
    for (let i = 0; i < st.segs; i++) {
      const k = st.k[i], c = 2 * M.zeta * Math.sqrt(k);
      st.vel[i] = clamp(st.vel[i] + (-k * st.off[i] - c * st.vel[i]) * h, -lim * 30, lim * 30);
      st.off[i] = clamp(st.off[i] + st.vel[i] * h, -lim, lim);
    }
  }
  poseAll(P);
  // leaves lag behind the stem they hang on (inertia), then spring back
  const kL = M.leafK, cL = 2 * Math.max(0.15, M.zeta) * Math.sqrt(kL);
  eachLeaf(P, (lf, p) => {
    if (lf.pa === undefined) { lf.pa = p[2]; lf.pav = 0; }
    const av = (p[2] - lf.pa) / h, al = clamp((av - lf.pav) / h, -2000, 2000);
    lf.pa = p[2]; lf.pav = av;
    lf.v += (-kL * lf.o - cL * lf.v - al * 0.9) * h;
    lf.o = clamp(lf.o + lf.v * h, -0.7, 0.7);
  });
  // hanging fruit: pendulum driven by the motion of its attachment point
  const kP = 70, cP = 2 * (0.08 + M.zeta * 0.3) * Math.sqrt(kP);
  eachHangingFruit(P, (fr, p) => {
    if (fr.px === undefined) { fr.px = p[0]; fr.pvx = 0; }
    const vx = (p[0] - fr.px) / h, ax = clamp((vx - fr.pvx) / h, -4000, 4000);
    fr.px = p[0]; fr.pvx = vx;
    fr.v += (-kP * Math.sin(fr.o) - cP * fr.v + ax / fruitLen(P) * Math.cos(fr.o) * 0.6) * h;
    fr.o = clamp(fr.o + fr.v * h, -0.9, 0.9);
  });
}

function energy(P) {
  let e = 0;
  for (const st of P.all) for (let i = 0; i < st.segs; i++) e += Math.abs(st.off[i]) + Math.abs(st.vel[i]) * 0.05;
  eachLeaf(P, lf => { e += Math.abs(lf.o) + Math.abs(lf.v) * 0.05; });
  for (const st of P.all) for (const fr of st.fruits) e += Math.abs(fr.o || 0) + Math.abs(fr.v || 0) * 0.05;
  return e;
}

// Advance one frame. Returns true while the plant is still moving.
function simulate(P, dt) {
  if (P.ptr) interact(P, dt);
  const n = Math.ceil(dt / (1 / 120)), h = dt / n;
  for (let i = 0; i < n; i++) stepPhysics(P, h);
  if (P.ptr || energy(P) > 0.01) return (P.awake = true);
  initPhysics(P);                                            // settled: snap exactly to rest
  return (P.awake = false);
}

// =====================================================================
//  Draw (low-res, then quantized)
// =====================================================================
function drawPlant(ctx, P) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  poseAll(P);
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = '#000';
  // ground first, so it sits behind the plant and drooping parts stay visible
  ctx.fillRect(0, BASE_Y, W, 0.5);
  if (P.seed) {                                    // half-buried seed at the base
    if (P.die > 0.6) ctx.fillStyle = DIE_COL;
    ctx.beginPath();
    ctx.ellipse(CX, BASE_Y + 0.6, P.seed.r * 1.3, P.seed.r, P.seed.ang, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#000';
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // fallen leaves lie on the ground, behind the plant
  if (P.health < 1) eachLeaf(P, lf => {
    if (leafFallen(P, lf)) drawLeaf(ctx, P, DIE_COL, lf.fall.x, lf.fall.y, lf.fall.a, lf.size * 0.9, lf.side, lf.pet, 0);
  });

  // Leaves are stacked in a per-individual random order; the deepest ones sit behind the stems.
  const leaf = (lf, p) => {
    if (leafFallen(P, lf)) return;
    drawLeaf(ctx, P, leafDying(P, lf) ? DIE_COL : LEAF_SHADES[lf.sh ?? 0], p[0], p[1],
             leafDroop(P, p[2] + lf.ang + lf.o, lf.side), lf.size, lf.side, lf.pet, (p[3] || 2) / 2 + LEAF_GAP + 0.6);
  };
  eachLeafByDepth(P, leaf, true);
  drawStems(ctx, P);
  const fruit = (fr, p, part, st) => {
    if (!organShown(P, fr, st, 'FRUIT', FRUIT_MIN)) return;
    drawFruit(ctx, P, p[0], p[1], p[2] + fr.side * 1.2, p[3], fr, part, st && segDead(P, st, fr.t) ? DIE_COL : undefined);
  };
  const flower = (fl, p, st) => {
    if (!organShown(P, fl, st, 'FLOWER', FLOWER_MIN)) return;
    const fa = p[2] + (fl.rot || 0), sc = fl.s || 1;
    const col = st && segDead(P, st, fl.t) ? DIE_COL : P.flower.shades[fl.sh ?? 1] || P.flower.color;
    let x = p[0], y = p[1], spare;
    if (fl.side) {                                 // axillary flower on a short stalk
      const a = p[2] + fl.side * 0.9;
      const x2 = x + Math.sin(a) * 4, y2 = y - Math.cos(a) * 4;
      spare = [x, y, x2, y2, p[3] / 2 + FLOWER_GAP + 0.6];
      eraseGap(ctx, FLOWER_GAP, spare, g => drawFlower(ctx, P, x2, y2, fa, sc, g));
      ctx.lineWidth = 1.25; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      x = x2; y = y2;
    } else {                                       // tip flower: spare the stem running into it
      const back = P.flower.r * sc * 1.3 + FLOWER_GAP;
      spare = [x, y, x - Math.sin(p[2]) * back, y + Math.cos(p[2]) * back, p[3] / 2 + FLOWER_GAP + 0.3];
      eraseGap(ctx, FLOWER_GAP, spare, g => drawFlower(ctx, P, x, y, fa, sc, g));
    }
    drawFlower(ctx, P, x, y, fa, sc, 0, col);
  };
  // hanging-fruit stalks: behind every leaf, flower and fruit, like thin bits of stem
  if (P.fruit) for (const st of P.all) for (const fr of st.fruits) fruit(fr, ptAt(st, fr.t), 'stalk', st);
  // front leaves (unless mixed in below). Each one cuts a thin white gap into whatever is
  // behind it (other leaves, stems) except around its own attachment point.
  if (!MIX_Z) eachLeafByDepth(P, leaf, false);
  // fruit, flowers (and with MIX_Z front leaves) in their fixed stacking order
  for (const [kind, o, st] of frontOrder(P, MIX_Z)) {
    const p = st ? ptAt(st, o.t) : baseLeafPt(P);
    if (kind === 'leaf') leaf(o, p); else if (kind === 'fruit') fruit(o, p, 'fruit', st); else flower(o, p, st);
  }
  ctx.restore();
}

// Run fn with the plant posed at rest (no touch offsets), then restore the current pose.
function atRest(P, fn) {
  const offs = P.all.map(st => st.off);
  P.all.forEach(st => { st.off = null; });
  poseAll(P);
  try { return fn(); }
  finally { P.all.forEach((st, i) => { st.off = offs[i]; }); poseAll(P); }
}

// Stacking order of fruit, flowers and (mix only) front leaves, as [kind, organ, stem] items
// (stem null for a base-rosette leaf). Worked out once per plant from its rest pose and cached,
// so parts never swap in front of / behind each other while the plant moves. A plant is rebuilt
// when it grows, so the order is recalculated then.
function frontOrder(P, mix) {
  const key = mix ? 'zMix' : 'zPlain';
  return P[key] ??= atRest(P, () => {
    const fruits = [], flowers = [];
    if (P.fruit) for (const st of P.all) st.fruits.forEach((fr, i) => fruits.push([fr, ptAt(st, fr.t), st.path + '.' + i, st]));
    if (P.flower) for (const st of P.all) st.flowers.forEach((fl, i) => flowers.push([fl, ptAt(st, fl.t), st.path + '.' + i, st]));
    if (!mix) {
      // Fruit before flowers, so flowers are always in front. Lower fruit first, so fruit
      // higher up the plant sits in front of the fruit below it.
      fruits.sort((a, b) => b[1][1] - a[1][1]);
      return [...fruits.map(([fr, , , st]) => ['fruit', fr, st]), ...flowers.map(([fl, , , st]) => ['flower', fl, st])];
    }
    // Mixed: front leaves, fruit and flowers stack by the branch they grow on, in the order the
    // stems are drawn (see stemOrder), so everything on a nearer branch is in front of everything
    // on a farther one. Base-rosette leaves sit behind all of them. Within one branch the order
    // is random per individual and stable while growing; flowers lean towards the front, so
    // most still show, but some end up behind a leaf of their own branch.
    if (!P.leafOrder) eachLeafByDepth(P, () => {}, false);   // builds P.leafOrder
    const rank = new Map(stemOrder(P).map((st, i) => [st, i]));
    // Sort key: [branch rank, z within branch, item, attach point (organs)].
    const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
    const organs = [];
    for (const [fr, p, key, st] of fruits) {
      fr.z ??= P.E.ri('FRUIT', 'z' + key);
      organs.push([rank.get(st), fr.z, ['fruit', fr, st], p]);
    }
    for (const [fl, p, key, st] of flowers) {
      fl.z ??= 0.25 + 0.75 * P.E.ri('FLOWER', 'z' + key);
      organs.push([rank.get(st), fl.z, ['flower', fl, st], p]);
    }
    const items = [...organs];
    for (const [lf, st] of P.leafOrder) {
      if (lf.depth < BACK_LEAVES) continue;
      const p = st ? ptAt(st, lf.t) : baseLeafPt(P);
      let k = [st ? rank.get(st) : -1, (lf.depth - BACK_LEAVES) / (1 - BACK_LEAVES)];
      // A leaf that shares its attach point with a flower/fruit (same node, within SAME_SPOT)
      // goes behind it, so it never looks like it grows out of the flower's centre.
      for (const o of organs) {
        if (Math.hypot(o[3][0] - p[0], o[3][1] - p[1]) < SAME_SPOT && cmp(k, o) > 0) k = [o[0], o[1] - 1e-6];
      }
      items.push([k[0], k[1], ['leaf', lf, st]]);
    }
    return items.sort(cmp).map(it => it[2]);
  });
}
const SAME_SPOT = 1;   // plant units: a leaf this close to a flower/fruit's attach point shares its node
let MIX_Z = true;   // display option: stack front leaves, fruit and flowers by branch, randomly within it

// Stacking order of stems: main stems in a random order, each followed by its branches
// (depth first, siblings in a random order). Random per individual, keyed on each stem's path
// so it doesn't change while the plant grows. drawStems draws in this order too.
const stemZ = (P, st) => st.z ?? (st.z = P.E.ri('STEM', 'z' + st.path));
const byStemZ = (P, list) => [...list].sort((a, b) => stemZ(P, a) - stemZ(P, b));
function stemOrder(P) {
  const out = [];
  const visit = st => { out.push(st); byStemZ(P, st.children).forEach(visit); };
  byStemZ(P, P.stems).forEach(visit);
  return out;
}

// Stems (and bulb). Solid black, or with STEM_OUTLINE: white with a black outline
// (or, with STEM_INVERT, black with a white outline).
// Every stem and branch is drawn in the outline colour, then again in the fill colour shrunk
// by the outline width (or, with STEM_OUTSIDE, the outline grown by its width and the fill at
// full width, so the outline sits outside the stem).
// Each has its own outline, except at its base: a branch merges into its parent where it
// attaches, and a main stem merges into the bulb and into the main stems drawn before it
// (see mergeBase). The bulb is its own shape, behind the stems.
// Parts thinner than two outlines: with a white fill they get none and stay solid black;
// with a black fill they keep a 1px black core, so fine twigs never vanish.
let STEM_OUTLINE = 2;                 // outline width in rendered pixels; 0 = solid black stems
let STEM_INVERT = true;              // black fill + white outline instead of the reverse
let STEM_OUTSIDE = true;             // outline drawn outside the stem (stem keeps its full width)
function drawStems(ctx, P) {
  const o = STEM_OUTLINE / RES;
  // shrink of the outline pass and of the fill pass; negative = grow
  const oLine = STEM_OUTSIDE ? -o : 0, oFill = STEM_OUTSIDE ? 0 : o, oReach = STEM_OUTSIDE ? o : 0;
  const LINE = STEM_INVERT ? '#fff' : '#000', FILL = STEM_INVERT ? '#000' : '#fff';
  // width of a stem part of full width w, shrunk by `shrink` on each side (0 = don't draw)
  const inner = (w, shrink) => {
    const r = w - 2 * shrink;
    if (shrink && STEM_INVERT) return Math.max(r, 1 / RES);
    return r <= 0.5 / RES ? 0 : r;
  };
  const bulb = shrink => {
    if (!P.bulb) return;
    const rx = P.bulb.r * P.fit - shrink, ry = P.bulb.ry * P.fit - shrink;
    if (rx > 0 && ry > 0) {
      const dead = P.die > 0.8 && ctx.fillStyle === '#000000';      // the bulb dies last
      if (dead) { ctx.save(); ctx.fillStyle = DIE_COL; }
      ctx.beginPath(); ctx.ellipse(CX, BASE_Y - P.bulb.ry * P.fit, rx, ry, 0, 0, TAU); ctx.fill();
      if (dead) ctx.restore();
    }
  };
  const tree = (stems, shrink) => {
    for (const st of stems) {
      for (let i = 0; i < st.segs; i++) {
        const a = st.pts[i], b = st.pts[i + 1];
        const w = inner(Math.max(1.25, stemW(st, (i + 0.5) / st.segs)), shrink);
        if (!w) continue;
        ctx.lineWidth = w;
        // dead stem parts: their black is drawn as DIE_COL (dithered later)
        const dead = segDead(P, st, (i + 0.5) / st.segs) && ctx.strokeStyle === '#000000';
        if (dead) { ctx.save(); ctx.strokeStyle = DIE_COL; }
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        if (dead) ctx.restore();
      }
      drawTexture(ctx, P, st, o ? 'knots' : 'all', shrink);
    }
  };
  // Repaint the filled interior of what a stem grows out of (`parent`, whose width there is
  // pw) around the stem's base: this wipes the stem's outline inside it, so the stem grows
  // out of it seamlessly while everywhere else it keeps its own outline.
  const mergeBase = (st, parent, pw) => {
    const a0 = st.pts[0];
    const D = pw + Math.max(1.25, st.w0) * 1.5 + oReach;      // how far around the joint to merge
    for (let i = 0; i < parent.segs; i++) {
      const a = parent.pts[i], b = parent.pts[i + 1];
      if (Math.min(Math.hypot(a[0] - a0[0], a[1] - a0[1]), Math.hypot(b[0] - a0[0], b[1] - a0[1])) > D) continue;
      const w = inner(Math.max(1.25, stemW(parent, (i + 0.5) / parent.segs)), oFill);
      if (!w) continue;
      ctx.lineWidth = w;
      const dead = segDead(P, parent, (i + 0.5) / parent.segs) && ctx.strokeStyle === '#000000';
      if (dead) { ctx.save(); ctx.strokeStyle = DIE_COL; }
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      if (dead) ctx.restore();
    }
  };
  // Same for the bulb: repaint its filled interior, but only in a disc around the stem's base.
  const mergeBulb = st => {
    if (!P.bulb) return;
    const a0 = st.pts[0], D = Math.max(1.25, st.w0) * 1.5 + 1 + oReach;
    ctx.save();
    ctx.beginPath(); ctx.arc(a0[0], a0[1], D, 0, TAU); ctx.clip();
    bulb(oFill);
    ctx.restore();
  };
  // one outlined shape: outline colour, then fill colour inside. Thorns are solid black and go
  // in between, over the outline, so they stay attached to a black core across a white outline.
  const outlined = (draw, stems, merge) => {
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = LINE; draw(oLine); ctx.restore();
    for (const st of stems) drawTexture(ctx, P, st, 'thorns', 0);
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = FILL;
    if (merge) merge();
    draw(oFill);
    ctx.restore();
  };
  if (!o) { bulb(0); tree(P.all, 0); return; }
  outlined(bulb, []);
  // Each stem and branch is its own outlined shape, drawn after its parent (so it sits in
  // front of it wherever it crosses it). Stacking order among main stems and among the
  // branches of one stem is random per individual, keyed on the path so it doesn't change
  // while the plant grows.
  const byZ = list => byStemZ(P, list);                     // same order as stemOrder(P)
  const visit = (st, merge) => {
    outlined(s => tree([st], s), [st], merge);
    for (const c of byZ(st.children)) visit(c, () => mergeBase(c, st, stemW(st, c.t)));
  };
  const done = [];
  for (const root of byZ(P.stems)) {
    const before = [...done];
    visit(root, () => { mergeBulb(root); for (const r of before) mergeBase(root, r, Math.max(1.25, r.w0)); });
    done.push(root);
  }
}

// which: 'all' | 'knots' (round bumps, part of the outlined shape) | 'thorns'
function drawTexture(ctx, P, st, which = 'all', shrink = 0) {
  const tex = P.texture;
  if (tex === 0 || st.len < 4) return;
  if (which === 'knots' && tex === 3) return;
  if (which === 'thorns' && tex !== 3) return;
  const step = [0, 7, 3, 5][tex];
  for (let d = step; d < st.len - 1; d += step) {
    const p = ptAt(st, d / st.len), w = p[3];
    // knots, beads and thorns die back with their stem
    const dead = segDead(P, st, d / st.len) && ctx.fillStyle === '#000000';
    if (dead) { ctx.save(); ctx.fillStyle = DIE_COL; }
    if (tex === 1 || tex === 2) {
      const r = w / 2 + (tex === 1 ? 1 : 0.9) - shrink;
      if (r > 0) { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.fill(); }
    } else {
      for (const sd of [-1, 1]) {
        const a = p[2] + sd * 1.0, bx = p[0] + Math.cos(p[2]) * sd * w / 2, by = p[1] + Math.sin(p[2]) * sd * w / 2;
        ctx.beginPath();
        ctx.moveTo(bx - Math.sin(p[2]) * 0.8, by + Math.cos(p[2]) * 0.8);
        ctx.lineTo(bx + Math.sin(a) * 2.6, by - Math.cos(a) * 2.6);
        ctx.lineTo(bx + Math.sin(p[2]) * 0.8, by - Math.cos(p[2]) * 0.8);
        ctx.fill();
      }
    }
    if (dead) ctx.restore();
  }
}

// Leaf outline: half-width hw(t) and centre offset c(t), t along the leaf (0 base -> 1 tip).
function leafProfile(lf, t) {
  const S = Math.sin(Math.PI * t);
  let hw, c = 0;
  switch (lf.shape) {
    case 0: hw = 0.46 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)); break;               // round
    case 1: hw = 0.3 * Math.pow(S, 0.75); break;                                           // oval
    case 2: hw = 0.46 * Math.pow(t, 0.6) * Math.pow(1 - t, 1.1); break;                     // lance
    case 3: hw = 0.42 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.22 + 0.78 * t))), 0.8); break; // heart
    case 4: hw = 0.34 * Math.pow(S, 0.6) * (0.6 + 0.4 * Math.abs(Math.cos(t * Math.PI * lf.lobes))); break; // lobed
    case 5: hw = 0.1 * Math.pow(S, 0.8); break;                                             // fan blade
    case 6: hw = 0.05 * (1 - t) + 0.012; break;                                             // needle
    default: hw = 0.17 * Math.pow(S, 0.8); c = 0.3 * S;                                     // crescent
  }
  if (lf.serrated && (lf.shape < 5 || lf.shape === 7)) hw *= 0.7 + 0.3 * ((t * lf.teeth) % 1); // serrated edge (fan/needle get barbs)
  return [hw * lf.asp, c];
}
// Outline of one leaf blade as a Path2D, in blade space (base at 0,0, tip at 0,-len).
function bladePath(lf, len, flip) {
  const N = 16, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, [hw, c] = leafProfile(lf, t);
    const h = t < 0.92 ? Math.max(hw * len, 0.6) : hw * len;
    top.push([(c * len) * flip + h, -t * len]);
    bot.push([(c * len) * flip - h, -t * len]);
  }
  const path = new Path2D();
  if (lf.shape === 3) path.moveTo(0, -0.14 * len);                  // heart notch
  top.forEach(p => path.lineTo(p[0], p[1]));
  bot.reverse().forEach(p => path.lineTo(p[0], p[1]));
  path.closePath();
  return path;
}
let LEAF_GAP = 0;            // width of the white gap cut around each leaf (plant units)
let LEAF_COLOR = '#000000';            // display option, not a gene
let LEAF_SHADES = shadesOf(LEAF_COLOR, LEAF_SHADE_STEPS);   // per-leaf brightness variants of it
let FLOWER_GAP = 0, FRUIT_GAP = 0;   // same idea for flowers and fruit (0 = off)

// Capsule (a fat line segment with round ends) as one closed sub-path, used to
// spare the stem/stalk where an organ attaches from its gap.
function capsule(path, x1, y1, x2, y2, hw) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  path.moveTo(x2 + Math.cos(ang - Math.PI / 2) * hw, y2 + Math.sin(ang - Math.PI / 2) * hw);
  path.arc(x2, y2, hw, ang - Math.PI / 2, ang + Math.PI / 2);
  path.arc(x1, y1, hw, ang + Math.PI / 2, ang + Math.PI * 1.5);
  path.closePath();
}
// Erase a band of width `gap` around whatever draw(gap) outlines, except inside the capsule.
function eraseGap(ctx, gap, spare, draw) {
  if (gap <= 0) return;
  ctx.save();
  const keep = new Path2D();
  keep.rect(-W, -H, W * 3, H * 3);
  capsule(keep, ...spare);
  ctx.clip(keep, 'evenodd');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = gap * 2; ctx.lineJoin = 'round';
  draw(gap);
  ctx.restore();
}

function drawLeaf(ctx, P, col, x, y, a, L, side, pet, spare = 2.2) {
  if (L < 1.5) return;
  const lf = P.leaf;
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = col;
  ctx.translate(x, y); ctx.rotate(a);
  if (pet) {
    ctx.lineWidth = 1.25; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -pet); ctx.stroke();
    ctx.translate(0, -pet);
  }
  const blades = lf.shape === 5 ? [-0.85, -0.42, 0, 0.42, 0.85].map(b => b * lf.asp)
               : lf.shape === 6 ? [-0.32, 0, 0.32].map(b => b * lf.asp) : [0];
  const flip = side < 0 ? -1 : 1;
  const bladeLen = b => L * (lf.shape === 5 ? 1 - Math.abs(b) * 0.25 : 1);
  const paths = blades.map(b => bladePath(lf, bladeLen(b), flip));

  // White gap: erase a thin band around the whole leaf before filling it, so
  // overlapping leaves (and stems behind them) stay separate shapes instead of
  // merging into one black blob. The leaf base is spared so it stays attached.
  if (L >= 3 && LEAF_GAP > 0) {
    ctx.save();
    const keep = new Path2D();
    keep.rect(-L * 3, -L * 3, L * 6, L * 6);
    keep.arc(0, pet ? pet : 0, spare, 0, TAU);              // spare the stem where the leaf attaches
    ctx.clip(keep, 'evenodd');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = LEAF_GAP * 2; ctx.lineJoin = 'round';
    blades.forEach((b, i) => { ctx.save(); ctx.rotate(b); ctx.stroke(paths[i]); ctx.restore(); });
    ctx.restore();
  }

  blades.forEach((b, bi) => {
    const len = bladeLen(b);
    ctx.save(); ctx.rotate(b);
    ctx.fill(paths[bi]);

    // Thin multi-blade leaves (fan, needle) have no room for cut-outs, so every
    // pattern gets its own blade-level expression instead. Otherwise those
    // alleles would be silent duplicates of "solid".
    // Pattern scale: grows with the leaf (clamped) times the patternSize gene.
    const ps = clamp(len / 10, 0.7, 1.5) * lf.pscale;
    if (blades.length > 1 && lf.pattern !== 0 && len >= 4) {
      const tip = [0, -len];
      ctx.lineWidth = clamp(1.2 * ps, 0.5, 2.4);
      if (lf.pattern === 1) {                                        // forked tips
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(tip[0], tip[1]);
          ctx.lineTo(s * len * 0.16 * lf.pscale, tip[1] - len * 0.16 * lf.pscale); ctx.stroke();
        }
      } else if (lf.pattern === 2) {                                 // segmented: gap across the blade
        ctx.save(); ctx.globalCompositeOperation = 'destination-out';
        const gh = 1.4 * ps; ctx.fillRect(-3, -len * 0.5 - gh / 2, 6, gh);
        ctx.restore();
      } else {                                                       // knobbed tips
        ctx.beginPath(); ctx.arc(tip[0], tip[1], 1.4 * ps, 0, TAU); ctx.fill();
      }
      if (lf.serrated) {                                             // serrated edge on a thin blade = barbs
        for (const t of [0.35, 0.62]) for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(0, -t * len);
          ctx.lineTo(s * 2.2 * ps, -t * len - 2 * ps); ctx.stroke();
        }
      }
    }
    // Patterns are negative space (cut out of the silhouette)
    if (blades.length === 1 && len >= 6 && lf.pattern !== 0 && lf.pattern !== 3) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      if (lf.pattern === 1) {                                        // midrib
        ctx.lineWidth = clamp(1.3 * ps, 0.5, 3.2); ctx.beginPath();
        for (let i = 2; i <= 13; i++) {
          const t = i / 16, [, c] = leafProfile(lf, t);
          ctx.lineTo(c * len * flip, -t * len);
        }
        ctx.stroke();
      } else if (lf.pattern === 2) {                                 // holes
        const nh = len > 11 ? 4 : 2;
        for (let k = 0; k < nh; k++) {
          const t = 0.3 + 0.42 * (nh === 1 ? 0.5 : k / (nh - 1)), [hw, c] = leafProfile(lf, t);
          const sd = k % 2 ? 1 : -1, r = clamp(hw * 10 * 0.32 * ps, 0.45, hw * len * 0.4);   // stays inside the leaf
          ctx.beginPath(); ctx.ellipse((c * len) * flip + sd * hw * len * 0.42, -t * len, r, r * 1.3, 0, 0, TAU); ctx.fill();
        }
      } else if (lf.pattern === 4) {                                 // spots
        for (const [st, sy] of lf.spots) {
          const [hw, c] = leafProfile(lf, st);
          ctx.beginPath(); ctx.arc((c * len) * flip + sy * hw * len * 0.55, -st * len, clamp(0.75 * ps, 0.3, hw * len * 0.35), 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  });
  ctx.restore();
}

// erase > 0: outline pass for the white gap (fill + stroke every part, no colour).
function drawFlower(ctx, P, x, y, a, scale, erase = 0, col = P.flower.color) {
  const F = P.flower, r = F.r * scale;
  const paint = () => { ctx.fill(); if (erase) ctx.stroke(); };
  ctx.save(); ctx.translate(x, y); ctx.rotate(a + F.rot);
  ctx.fillStyle = col;
  for (let k = 0; k < F.n; k++) {
    ctx.save(); ctx.rotate(k * TAU / F.n);
    ctx.beginPath();
    switch (F.shape) {
      case 0: ctx.ellipse(0, -r * 0.55, r * 0.38, r * 0.5, 0, 0, TAU); break;          // round
      case 1: ctx.moveTo(0, 0); ctx.lineTo(r * 0.36, -r * 0.5); ctx.lineTo(0, -r * 1.05); ctx.lineTo(-r * 0.36, -r * 0.5); break; // pointed
      case 2: ctx.ellipse(0, -r * 0.6, Math.max(0.7, r * 0.15), r * 0.55, 0, 0, TAU); break; // thin
      default:                                                                         // notched
        ctx.ellipse(0, -r * 0.45, r * 0.3, r * 0.42, 0, 0, TAU);
        ctx.moveTo(r * 0.2 + r * 0.26, -r * 0.8); ctx.arc(r * 0.2, -r * 0.8, r * 0.26, 0, TAU);
        ctx.moveTo(-r * 0.2 + r * 0.26, -r * 0.8); ctx.arc(-r * 0.2, -r * 0.8, r * 0.26, 0, TAU);
    }
    paint(); ctx.restore();
  }
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(0, 0, Math.max(0.9, r * 0.3), 0, TAU); paint();
  ctx.restore();
}

// part: 'stalk' draws only a hanging fruit's stalk; anything else draws the fruit without it.
// Stalks get their own pass behind all leaves, flowers and fruit (see drawPlant), so a stalk
// never lands on top of another fruit.
function drawFruit(ctx, P, x, y, a, w, fr, part = 'fruit', col) {
  const Fr = P.fruit, r = Fr.r * (fr.s || 1);
  let cx, cy, dir, ex, ey;
  if (Fr.hang) {                                    // hangs under gravity, swings when disturbed
    dir = Math.PI + fr.o;
    const L = 2 + r;
    ex = x + Math.sin(dir) * L; ey = y - Math.cos(dir) * L;
    cx = ex + Math.sin(dir) * r * 0.9; cy = ey - Math.cos(dir) * r * 0.9;
  } else {
    dir = a;
    const off = w / 2 + r * 0.8;
    cx = x + Math.sin(dir) * off; cy = y - Math.cos(dir) * off;
  }
  if (part === 'stalk') {
    if (Fr.hang) {
      ctx.lineWidth = 1.25; ctx.strokeStyle = '#000';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    }
    return;
  }
  // white gap around the fruit; the stem/stalk it hangs from is spared
  eraseGap(ctx, FRUIT_GAP, [x, y, Fr.hang ? ex : cx, Fr.hang ? ey : cy, w / 2 + FRUIT_GAP + 0.6],
           g => fruitShape(ctx, Fr, r, cx, cy, dir, g));
  fruitShape(ctx, Fr, r, cx, cy, dir, 0, col || Fr.shades[fr.sh ?? 1] || Fr.color);
}
function fruitShape(ctx, Fr, r, cx, cy, dir, erase, col = Fr.color) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(dir);
  ctx.fillStyle = col;
  ctx.beginPath();
  switch (Fr.shape) {
    case 0: ctx.arc(0, 0, r, 0, TAU); break;
    case 1: ctx.ellipse(0, 0, r * 0.68, r * 1.2, 0, 0, TAU); break;
    case 2: ctx.arc(0, r * 0.25, r, 0, TAU); ctx.moveTo(-r * 0.75, -r * 0.2); ctx.lineTo(0, -r * 1.45); ctx.lineTo(r * 0.75, -r * 0.2); break;
    case 3: for (const [bx, by] of [[0, -0.5], [-0.6, 0.35], [0.6, 0.35], [0, 0.95]]) {
              ctx.moveTo(bx * r + r * 0.55, by * r); ctx.arc(bx * r, by * r, r * 0.55, 0, TAU);
            } break;
    default:
      ctx.arc(0, 0, r * 0.8, 0, TAU);
      for (let k = 0; k < 7; k++) {
        const q = k * TAU / 7;
        ctx.moveTo(Math.cos(q - 0.35) * r * 0.7, Math.sin(q - 0.35) * r * 0.7);
        ctx.lineTo(Math.cos(q) * r * 1.45, Math.sin(q) * r * 1.45);
        ctx.lineTo(Math.cos(q + 0.35) * r * 0.7, Math.sin(q + 0.35) * r * 0.7);
      }
  }
  ctx.fill(); if (erase) ctx.stroke();
  ctx.restore();
}

// Quantize: alpha threshold + snap to the plant palette. No anti-aliasing survives.
const low = document.createElement('canvas'); low.width = W * RES; low.height = H * RES;
const lctx = low.getContext('2d', { willReadFrequently: true });
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function renderPlant(P, target, wantPixels) {
  drawPlant(lctx, P);
  const img = lctx.getImageData(0, 0, low.width, low.height), d = img.data;
  const pal = [[0, 0, 0]];
  if (P.leafSize) LEAF_SHADES.forEach(c => pal.push(hexRgb(c)));
  if (P.flower) P.flower.shades.forEach(c => pal.push(hexRgb(c)));
  if (P.fruit) P.fruit.shades.forEach(c => pal.push(hexRgb(c)));
  if (STEM_OUTLINE) pal.push([255, 255, 255]);
  // Grey pixels (anti-aliasing between black and white stem parts) may only snap to grey
  // palette entries; otherwise mid-grey lands on whichever colour happens to be nearest.
  const chroma = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);
  // Mid-grey entries (e.g. the lighter shades of black leaves) only take pixels that are
  // almost exactly that grey, so black/white edge anti-aliasing doesn't turn into grey fringes.
  const grey = pal.map(c => chroma(...c) < 24);
  const midGrey = pal.map((c, k) => grey[k] && Math.max(...c) > 0 && Math.min(...c) < 255);
  const dying = P.health < 1, cell = RES;        // checkerboard cells are 1 plant unit wide
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] < 100) { d[p] = d[p + 1] = d[p + 2] = 255; }
    else if (dying && Math.abs(d[p] - d[p + 2]) < 24 && Math.min(d[p], d[p + 2]) - d[p + 1] > 50) {
      // DIE_COL, also where anti-aliasing mixed it with black or white (those stay on the
      // magenta line r = b > g, which no gene colour is on)
      const q = p >> 2, x = q % low.width, y = (q / low.width) | 0;
      const on = (((x / cell) | 0) + ((y / cell) | 0)) & 1;
      d[p] = d[p + 1] = d[p + 2] = on ? 0 : 255;
    } else {
      let best = 0, bd = 1e9;
      const isGrey = chroma(d[p], d[p + 1], d[p + 2]) < 24;
      for (let k = 0; k < pal.length; k++) {
        if (isGrey && !grey[k]) continue;
        const c = pal[k], dd = (d[p] - c[0]) ** 2 + (d[p + 1] - c[1]) ** 2 + (d[p + 2] - c[2]) ** 2;
        if (isGrey && midGrey[k] && dd > 300) continue;
        if (dd < bd) { bd = dd; best = k; }
      }
      [d[p], d[p + 1], d[p + 2]] = pal[best];
    }
    d[p + 3] = 255;
  }
  lctx.putImageData(img, 0, 0);
  if (target) {
    const tc = target.getContext('2d');
    tc.imageSmoothingEnabled = false;
    tc.drawImage(low, 0, 0, target.width, target.height);
  }
  return wantPixels ? new Uint32Array(d.buffer.slice(0)) : null;
}
