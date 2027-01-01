// Stem engine: build, pose, touch physics and drawing of a plant skeleton.
// Extracted from prototype/stem-lab/index.html (20 Dec 2026), which stays as the frozen reference.
// Classic script: defines globals (build, pose, step, render, mouse, CW, CH, GROUND…).
// Input: a parameter set P with plain level names (P.form is the builder: tree, shrub, upright, palm-like, creeping,
// rosette, tuft, bulb, leaf rosette, mat, climber, column, candelabra, globe, pads, caudex, and the new
// body plans arch, stilt, fountain, tentacle, net, ladder, balloon stack, spring, lantern, periscope).
'use strict';
// ---------------------------------------------------------------------------
//  Case (all sizes in plant pixels)
// ---------------------------------------------------------------------------
const CW = 160, BW = 160, WALL = (CW - BW) / 2, CH = 216, GROUND = 144, CEIL = 3, LW = 1;   // soil = bottom third; constant line width. BW: the width plants are sized to. The game makes CW larger. The walls stay where they were, but a plant that met one can be grown again without them (Kinds)
const Walls = { open: false, left: () => Walls.open ? 0 : WALL, right: () => CW - Walls.left(), of: p => p.free ? 0 : WALL };      // of: for a plant that is there already
const STEM_BUDGET = 40, SEG_BUDGET = 900;

const isAlien = v => v[0] === '*';
const clean = v => String(v).replace('*', '');

// ---------------------------------------------------------------------------
//  Keyed randomness: every choice is a hash of what it belongs to
// ---------------------------------------------------------------------------
function h32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}
const rndOf = seed => key => h32(seed + '|' + key) / 4294967296;
function pickW(weights, r) {
  const ks = Object.keys(weights); let tot = 0; for (const k of ks) tot += weights[k];
  let x = r * tot; for (const k of ks) { x -= weights[k]; if (x <= 0) return k; } return ks[ks.length - 1];
}

// Roll a full parameter set for a sub-form.
// Every parameter first rolls a typical level (template weights, sharpened, so the common level wins
// more often). Then 1–3 SIGNATURE traits are pushed far: an extreme level, an alien level, or, for the
// branch parameters, branches unlike the trunk. weird sets how many signatures and how often they go

// ---------------------------------------------------------------------------
//  Build: the fully grown skeleton, every part with a birth time
// ---------------------------------------------------------------------------
const SIZE_H = { tiny: 24, small: 44, medium: 72, large: 102, huge: 132 };
const SIZE_F = { tiny: 0.6, small: 0.8, medium: 1, large: 1.2, huge: 1.4 };
const LEAF_PX = { none: 0, tiny: 4, small: 7, medium: 11, large: 17, huge: 26 };
const LEAF_ANG = { upright: 0.45, spreading: 0.95, drooping: 1.9 };
const BR_ANG = { steep: 0.35, spreading: 0.8, flat: 1.25, drooping: 1.0, 'curl back': 1.1 };
const TIP_W = { woody: { slender: 0.7, medium: 1.1, stout: 3.2 }, herbaceous: { slender: 0.8, medium: 1.1, stout: 2 }, fleshy: { slender: 2.2, medium: 3.2, stout: 5 } };
// While building, births only say what comes after what: PL between two nodes, DUR for one to stretch. schedule() turns them into the real clock.
const PL = 0.05, DUR = 0.14;

const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const UP = -Math.PI / 2;

function build(P, seed) {
  const R = rndOf(seed);
  const RG = rndOf(P.gseed || seed);   // the shape gene: New seed keeps it, so a re-roll is a sibling with the same body shape
  const segs = [], leaves = [], arms = [], buds = [];
  const H = SIZE_H[P.size], SF = SIZE_F[P.size];
  const kind = clean(P.kind), curve = clean(P.curve), taper = clean(P.taper), rhythm = clean(P.rhythm), dir = clean(P.dir);
  const depth = +P.depth, lpn = +clean(P.lpn), leafPx = LEAF_PX[P.leaf], armType = clean(P.arm);
  const stoutK = { slender: 1.35, medium: 1, stout: 0.45 }[P.stout];       // Corner: stout = fewer branches
  const nodeK = { slender: 1.3, medium: 1, stout: 0.65 }[P.stout]           // ... and fewer, longer internodes
    / ({ short: 0.7, normal: 1, long: 1.45 }[P.internodes] || 1);   // internode length: same height, fewer and longer, or more and shorter
  const oneSide = R('oneSide') < 0.5 ? 1 : -1;
  const plantState = { axes: 0, per: {} };
  const queue = [];   // branches are grown breadth-first, so the budget reaches every level
  const fleshy = kind === 'fleshy';
  const wTip = TIP_W[kind][P.stout] * SF;

  // Target heading of an axis at u (0 base, 1 tip), before curve effects.
  function targetFn(kindOf, side, init) {
    if (kindOf === 'main') {
      if (dir === 'sideways then up') return u => u < 0.35 ? (side > 0 ? 0 : Math.PI) + side * 0.15 * -1 : UP;
      if (dir === 'down then up') return u => u < 0.3 ? init : UP;
      return () => UP;
    }
    const a = clean(P.angle);
    if (a === 'steep') return () => UP;
    if (a === 'flat') return () => (side > 0 ? 0 : Math.PI);
    if (a === 'drooping') return () => (side > 0 ? 1.0 : Math.PI - 1.0);
    if (a === 'curl back') return u => u < 0.55 ? (side > 0 ? 1.1 : Math.PI - 1.1) : UP;
    return () => init;   // spreading: keeps its first heading
  }

  // ---- trunk vs branches, inherited drift, bud sports ----------------------
  const bOf = k => { const v = P['b_' + k]; return v && v !== 'same' ? clean(v) : null; };
  const bKind = bOf('kind'), bCurve = bOf('curve'), bPattern = bOf('pattern'), bStout = bOf('stout');
  const bStoutK = { slender: 1.35, medium: 1, stout: 0.45 }[bStout || P.stout];
  const WEIRD = P.weird ?? 0.3;
  const D0 = { a: 0, c: 1, l: 1, w: 1, g: 1 };
  const SPORTS = ['broom', 'fleshy', 'spiral', 'giant', 'weeping'];
  const sportsFound = [];
  // Sports are rare: about one branched plant in ten at the default weirdness (about 4% at none, 20% at full) carries one,
  // on a single limb. Whether it does, and which limb, comes from the plant's seed, so siblings differ.
  const sportPlant = R('sportPlant') < 0.06 + 0.25 * (P.weird ?? 0.3);
  const tipW = (k, order) => TIP_W[k][order === 0 ? P.stout : (bStout || P.stout)] * SF;
  // What a new branch gets from the axis it grows on: the branch rules (if it leaves the trunk),
  // a drifted copy of the parent's traits (angle, curve strength, length, girth, uprightness), and
  // rarely a bud sport: a branch that mutated, which all its own branches inherit.
  function inherit(o, path) {
    const fromTrunk = o.order === 0;
    let kindC = fromTrunk && bKind ? bKind : o.kind;
    let curveC = fromTrunk && bCurve ? bCurve : (o.curve || curve);
    const patC = fromTrunk && bPattern ? bPattern : o.pattern;
    const d = o.drift || D0, amp = 0.6 + WEIRD;
    const j = k => (R(path + ':d' + k) - 0.5) * 2 * amp;
    const drift = { a: d.a * 0.6 + 0.18 * j('a'), c: Math.max(0.2, d.c * (1 + 0.3 * j('c'))), l: Math.max(0.4, d.l * (1 + 0.18 * j('l'))),
                    w: Math.max(0.5, d.w * (1 + 0.12 * j('w'))), g: Math.max(0.2, d.g * (1 + 0.3 * j('g'))) };
    let sport = o.sport || null;
    if (!sport && !o.wFix && sportPlant && !sportsFound.length && R(path + ':sport') < 0.15) {
      sport = SPORTS[Math.floor(R(path + ':sportK') * SPORTS.length)];
      sportsFound.push(sport);
      if (sport === 'giant') { drift.l *= 1.7; drift.w *= 1.6; }
      if (sport === 'broom') drift.l *= 0.75;
      if (sport === 'fleshy') kindC = 'fleshy';
      if (sport === 'spiral') curveC = R(path + ':spC') < 0.5 ? 'spiral' : 'coil';
      if (sport === 'weeping') { curveC = 'arching'; drift.c = 2.2; drift.g *= 0.6; }
    }
    // a herbaceous shoot on a leafless plant (a succulent, say) gets small leaves: colour alone doesn't make it soft
    const lp = o.leafPx ?? (kindC === 'herbaceous' && leafPx === 0 && kind !== 'herbaceous' ? LEAF_PX.small : undefined);
    return { kind: kindC, curve: curveC, pattern: patC, drift, sport, leafPx: lp };
  }

  function addSeg(s) { s.id = segs.length; s.kids = []; if (s.parent >= 0) segs[s.parent].kids.push(s.id); segs.push(s); return s; }

  // Grow one axis: a chain of internodes ending in nodes.
  function axis(o) {
    if (o.order === 0) o.main = o.path;   // each main stem gets its own share of the stem budget
    const share = Math.floor(STEM_BUDGET / (o.mains || 1));
    plantState.per[o.main] = plantState.per[o.main] || 0;
    if (plantState.axes >= STEM_BUDGET || plantState.per[o.main] >= share) return -1;
    plantState.per[o.main]++;

    plantState.axes++;
    const ax = plantState.axes;
    let h = o.heading, x = o.x, y = o.y, prev = o.parent, prevAbs = o.parentAbs;
    const n = Math.max(1, o.nodes), side = o.side || (R(o.path + ':side') < 0.5 ? -1 : 1);
    const target = o.target || targetFn(o.order === 0 ? 'main' : 'branch', side, o.heading);
    const relayK = 2 + Math.floor(R(o.path + ':relayK') * 3);
    let relaySign = R(o.path + ':relaySign') < 0.5 ? -1 : 1, ceilinged = false, last = -1;
    const kp = o.key || o.path;   // shared key: two axes with the same key wander alike (ladder rails)
    const wander = R(kp + ':wander') * 10;
    const cv = o.curve || curve, dr = o.drift || D0, ck = dr.c, maxDepth = depth + (o.sport === 'broom' ? 2 : 0);
    const segKind = o.kind || kind;
    for (let i = 0; i < n && segs.length < SEG_BUDGET; i++) {
      const u = n > 1 ? i / (n - 1) : 1;
      // internode length: rhythm × squash
      let L = o.lenFn ? o.lenFn(i) : o.inter;
      if (!o.lenFn && rhythm === 'long-short') L *= i % 2 ? 0.45 : 1.55;
      if (!o.lenFn && rhythm === 'lengthening') L *= 0.4 + 1.2 * u;
      if (!o.lenFn && rhythm === 'shortening') L *= 1.6 - 1.2 * u;
      if (o.sport === 'broom') L *= 0.55;
      const sq = o.squash || 'none';
      const squashed = (sq === 'base' && u < o.rosetteEnd) || (sq === 'tips' && u > 0.72);
      if (squashed) L = Math.min(L, 0.35);
      const stalk = sq === 'base' && u >= o.rosetteEnd;
      // relay: the tip stops, a side bud takes over (zig-zag)
      if (o.pattern === 'relay' && !o.wFix && i > 0 && i % relayK === 0 && !squashed && prev >= 0) {
        const st = addSeg({ parent: prev, rel: 0, len: 1.6 * SF, birth: segs[prev].birth + PL, kind, axis: ax, order: o.order, u, stub: true });
        buds.push({ seg: st.id, birth: st.birth + DUR, grey: true });
        h += relaySign * 0.45; relaySign = -relaySign;
      }
      let off = 0;
      if (o.headFn) h = o.headFn(i);   // a drawn path (spring loops, prop roots): heading and length given per node
      else {
      // curve: turns that accumulate
      let pull = o.gtrop * dr.g;
      let tgt = target(u);
      if (cv === 'lean') tgt += side * 0.35 * ck;
      if (cv === 'arching') tgt += side * 2.0 * u * u * ck;
      if (cv === 'spiral') { h += side * (0.2 + 0.55 * u) * ck; pull *= 0.15; }
      if (cv === 'hooked tip' && u > 0.72) { h += side * 0.75 * ck; pull = 0; }
      if (cv === 'kinked' && R(kp + ':kink' + i) < 0.25) h += (R(kp + ':kinkS' + i) < 0.5 ? -1 : 1) * 0.7 * ck;
      if (o.climb) tgt += (o.climbAmp || 0.55) * Math.sin(u * (o.climbFreq || 9) + wander);
      if (o.tgtAdd) tgt += o.tgtAdd(u);
      if (o.tipCurl && u > 0.6) { h += side * o.tipCurl; pull *= 0.2; }   // tentacle tips: curl and search
      if (ceilinged) tgt = Math.cos(h) >= 0 ? 0.05 : Math.PI - 0.05;
      h += wrapA(tgt - h) * pull;
      // boundaries: ceiling, walls, soil
      if (y < CEIL + 7 && Math.sin(h) < 0) { ceilinged = true; h += wrapA((Math.cos(h) >= 0 ? 0 : Math.PI) - h) * 0.7; }
      if (x < Walls.left() + 4 && Math.cos(h) < 0) h += wrapA(UP - h) * 0.6;
      if (x > Walls.right() - 4 && Math.cos(h) > 0) h += wrapA(UP - h) * 0.6;
      if (!o.runner && !o.dive && y > GROUND - 2 && Math.sin(h) > 0) h += wrapA(UP - h) * 0.6;
      // curve: offsets that don't accumulate
      if (cv === 'zig-zag') off = (i % 2 ? 1 : -1) * 0.28 * ck;
      if (cv === 'S-wave') off = 0.5 * Math.sin(u * Math.PI * 3) * ck;
      if (cv === 'coil') off = 1.15 * Math.sin(i * 1.35) * Math.min(ck, 1.3);
      if (o.runner || squashed) off = 0;
      }
      if (o.wFix) off += (R(o.path + ':jit' + i) - 0.5) * (o.headFn ? 0.08 : 0.24);          // thick fleshy stems: never ruler-straight
      const sh = h + off;
      // the case: a stem that would leave it through a side wall or the top is cut short at the glass and stops there
      let atWall = false;
      if (!o.headFn) {
        const nx = x + Math.cos(sh) * L, ny = y + Math.sin(sh) * L; let kk = 1;
        if (nx < Walls.left() + 1) kk = Math.min(kk, (x - Walls.left() - 1) / (x - nx));
        if (nx > Walls.right() - 1) kk = Math.min(kk, (Walls.right() - 1 - x) / (nx - x));
        if (ny < 1) kk = Math.min(kk, (y - 1) / (y - ny));
        if (kk < 1) { if (kk < 0.1) break; L *= kk; atWall = true; }
      }
      // organic width: a slow swell plus a little noise; fleshy stems pinch where they join
      const isFleshy = (o.kind || kind) === 'fleshy';
      let wn = 1;
      if (isFleshy) {
        wn = 1 + 0.15 * Math.sin(i * 1.3 + R(o.path + ':wph') * 6.28) + 0.16 * (R(o.path + ':wn' + i) - 0.5);
        const gn = o.gene;
        if (gn) {
          // width profile along the stem: bottle (widest low), spindle, club (widest high), by how much (gs)
          const uu = 0.08 + 0.84 * u, prof = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(uu, gn.pk))), gn.ex);
          wn *= (1 - gn.gs * 0.65 * (1 - prof)) * (1 + gn.gs * 0.25);
          wn *= 1 + gn.lobeA * 3 * Math.sin(2 * Math.PI * gn.lobeN * u * 0.6 + gn.ph[0]);   // slow lumps along the body
          if (gn.waist && i % 2 && i < n - 1) wn *= 1 - gn.waist * 0.75;                       // segmented: pinched every other node
        }
        if (!o.noPinch) {
          if (i === 0) wn *= o.order === 0 ? 0.86 : 0.62;
          if (i === 1 && o.order > 0) wn *= 0.88;
          if (i === n - 1) wn *= 0.9;
        }
      }
      if (o.wTaper) wn *= 1 - o.wTaper * u;   // fixed-width soft stems that thin to the tip (tentacles)
      // the soil stops a curve from diving in
      let birth = o.birth + i * PL;
      if (stalk) birth += o.boltDelay;
      const s = addSeg({ parent: prev, rel: prev < 0 ? sh - UP : wrapA(sh - prevAbs), len: L, birth, kind: segKind, axis: ax, order: o.order, u,
                         bx: x, by: y, pinned: !!o.pinned, anchored: !!o.anchored, noLoad: !!o.noLoad, shape: o.shape, wFix: o.wFix, runner: !!o.runner, wn, gene: o.gene,
                         wt: tipW(segKind, o.order), wk: dr.w, sport: o.sport, offW: i === 0 ? o.offW || 0 : 0, ang: sh, att: i === 0 ? o.att : undefined });
      if (prev >= 0 && !segs[prev].next && !segs[prev].stub) segs[prev].next = s.id;
      if (prev >= 0 && segs[prev].axis === ax) segs[prev].next = s.id;
      x += Math.cos(sh) * L; y += Math.sin(sh) * L;
      prev = s.id; prevAbs = sh; last = s.id;
      if (atWall || (o.stopAtSoil && i > 1 && y >= GROUND - 0.5)) break;   // an arch has touched down: it roots here
      if (o.shape === 'pad' || o.shape === 'caudex') continue;
      // --- node: leaves, then branches at the same azimuths ---
      const az = [];
      const k = o.leavesPerNode || lpn;
      const phase = k === 1 ? i * 2.3998 : k === 2 ? (i % 2) * Math.PI / 2 : i * Math.PI / k;
      for (let j = 0; j < k; j++) az.push(phase + j * 2 * Math.PI / k + 0.12);
      const lpx = o.leafPx ?? leafPx;
      const leafy = lpx > 0 && (sq === 'tips' ? u > 0.7 : true) && !o.noLeaves && u >= (o.bareBelow || 0) && u <= (o.bareAbove ?? 1);
      if (leafy && o.wFix && isFleshy) bodyLeaves(s, o.path + ':' + i, L, o.wFix * wn, u, birth, lpx, o.leafK || 1);
      else if (leafy) {
        az.forEach((phi, j) => {
          const c = Math.cos(phi), sn = Math.sin(phi);
          if (o.leafSide && Math.sign(c) !== o.leafSide) return;   // ladder rails: leaves on the outer side, rungs stay visible
          let a = LEAF_ANG[P.langle];
          let size = lpx * (o.leafK || 1) * (0.85 + 0.3 * R(o.path + ':ls' + i + ':' + j));
          if (squashed && sq === 'base') { a = a * (1.35 - 0.7 * u / o.rosetteEnd); size *= 0.75 + 0.45 * (1 - u / o.rosetteEnd); }
          if (stalk) { if (o.scape) return; size *= 0.3; }
          // project the leaf onto the front view
          const projA = Math.atan2(c * Math.sin(a), Math.cos(a));
          const projL = Math.sqrt(Math.cos(a) ** 2 + (c * Math.sin(a)) ** 2);
          leaves.push({ seg: s.id, rel: projA, len: size * Math.max(0.3, projL), wid: size, birth: birth + DUR * 0.4, front: sn > -0.15,
                        shade: Math.floor(R(o.path + ':shade' + i + ':' + j) * 3), stalk: squashed ? 0 : size * 0.15 });
        });
      }
      // armature
      if (armType !== 'none' && !squashed && !o.noArms) {
        if (armType === 'prickles') { const m = 1 + Math.floor(R(o.path + ':pk' + i) * 2); for (let q = 0; q < m; q++) arms.push({ seg: s.id, t: R(o.path + ':pkt' + i + q), side: R(o.path + ':pks' + i + q) < 0.5 ? -1 : 1, type: 'prickle', birth }); }
        if (armType === 'thorns' && R(o.path + ':th' + i) < 0.55) arms.push({ seg: s.id, t: 1, side: Math.cos(az[0]) >= 0 ? 1 : -1, type: 'thorn', birth });
        if (armType === 'spines') {
          // areoles: not every node, jittered along the stem, each with its own spine count, lengths and angles
          const per = 1;
          for (let q = 0; q < per; q++) for (const sd of [-1, 1]) {
            const key = o.path + ':ar' + i + ':' + q + ':' + sd;
            if (R(key) < (isFleshy ? 0.3 : 0.22)) continue;
            const t = per === 1 ? 0.85 + 0.15 * R(key + 't') : (q + 0.25 + 0.5 * R(key + 't')) / per;
            arms.push({ seg: s.id, t, side: sd, type: 'spine', birth, v: R(key + 'v') });
          }
        }
        if (armType === 'hooks' && R(o.path + ':hk' + i) < 0.7) arms.push({ seg: s.id, t: 0.6, side: R(o.path + ':hks' + i) < 0.5 ? -1 : 1, type: 'hook', birth });
      }
      // runners: a short upright shoot at every node
      if (o.runner) {
        if (i > 0 && R(o.path + ':rs' + i) < 0.8)
          queue.push({ main: o.main, mains: o.mains, parent: s.id, parentAbs: sh, x, y, heading: UP + (R(o.path + ':ra' + i) - 0.5) * 0.4, nodes: 1 + Math.floor(R(o.path + ':rn' + i) * 3), inter: o.inter * 0.35,
                 order: 1, birth: birth + PL, path: o.path + '/r' + i, gtrop: 0.3, pattern: 'leader', target: () => UP, leavesPerNode: lpn });
        continue;
      }
      // lateral branches (leader, relay): one per leaf azimuth, by chance
      if (o.order < maxDepth && o.pattern !== 'fork' && !squashed && !stalk && o.branchZone(u)) {
        const pb = (o.pattern === 'leader' ? 0.55 : 0.32) * (o.order === 0 ? stoutK : bStoutK) / Math.sqrt(k) * (o.branchK || 1) * (o.sport === 'broom' ? 2.5 : 1);
        az.forEach((phi, j) => {
          const c = Math.cos(phi);
          if (clean(P.place) === 'one side' && Math.sign(c) !== oneSide) return;
          if (o.sideOnly && Math.abs(c) < 0.6) return;   // candelabra arms: seen from the side, not pointing at the viewer
          if (R(o.path + ':b' + i + ':' + j) > pb) return;
          const a = o.branchAngle || BR_ANG[clean(P.angle)];
          const projA = Math.atan2(c * Math.sin(a), Math.cos(a));
          const projL = Math.max(0.6, Math.sqrt(Math.cos(a) ** 2 + (c * Math.sin(a)) ** 2));
          const lf = o.pattern === 'leader' ? 0.4 + 0.8 * (1 - u) : 0.55 + 0.35 * R(o.path + ':bl' + i + j);
          const bs = c >= 0 ? 1 : -1, path = o.path + '/' + i + '.' + j, inh = inherit(o, path), hd = sh + projA + bs * inh.drift.a;
          const sameKind = (inh.kind || kind) === segKind;   // a branch of another kind grows to its own kind's girth
          queue.push({ main: o.main, mains: o.mains, parent: s.id, parentAbs: sh, x, y, heading: hd, nodes: Math.max(o.wFix ? 3 : 1, Math.round(n * (o.wFix ? 0.8 : lf) * 0.8 * inh.drift.l * (o.branchLen || 1))), inter: o.inter * 0.92 * projL,
                 order: o.order + 1, birth: birth + PL * 2, path, gtrop: sameKind ? o.branchGtrop || 0.14 : 0.14, pattern: inh.pattern, side: bs,
                 offW: o.wFix && !sameKind ? 0.42 : 0,   // a thin branch of another kind starts at a fat parent's edge, not inside it
                 branchZone: () => true, kind: inh.kind, curve: inh.curve, drift: inh.drift, sport: inh.sport, leafPx: inh.leafPx, wFix: o.wFix && sameKind ? o.wFix * (0.6 + 0.35 * R(o.path + ':bw' + i + j)) : undefined, squash: sq === 'tips' ? 'tips' : 'none',
                 gene: o.gene && sameKind ? jitterGene(o.gene, R, o.path + '/' + i + '.' + j) : undefined,
                 target: o.branchTarget && sameKind ? o.branchTarget(bs) : null });
        });
      }
    }
    // fork: the tip splits into equal arms
    if (o.pattern === 'fork' && o.order < maxDepth && last >= 0) {
      const m = +clean(P.arms), spread = m === 2 ? 0.42 : 0.6;
      for (let j = 0; j < m; j++) {
        const d = (j - (m - 1) / 2) * spread * (m === 2 ? 2 : 1), path = o.path + '/f' + j, inh = inherit(o, path), hd = prevAbs + d + (d >= 0 ? 1 : -1) * inh.drift.a;
        const sameKind = (inh.kind || kind) === segKind;
        queue.push({ main: o.main, mains: o.mains, parent: last, parentAbs: prevAbs, x, y, heading: hd, nodes: Math.max(2, Math.round(n * 0.7 * inh.drift.l)), inter: o.inter * 0.9,
               order: o.order + 1, birth: segs[last].birth + PL, path, gtrop: 0.08, pattern: inh.pattern, side: d >= 0 ? 1 : -1,
               branchZone: inh.pattern === 'fork' ? () => false : () => true, target: (h0 => () => h0)(hd), squash: o.squash === 'tips' ? 'tips' : 'none', wFix: o.wFix && sameKind ? o.wFix * 0.85 : undefined,
               kind: inh.kind, curve: inh.curve, drift: inh.drift, sport: inh.sport, leafPx: inh.leafPx,
               gene: o.gene && sameKind ? jitterGene(o.gene, R, o.path + '/f' + j) : undefined });
      }
    }
    if (o.bud && last >= 0) buds.push({ seg: last, birth: segs[last].birth + DUR });
    return last;
  }

  // Leaves on a fat fleshy body (column, candelabra arm, pad, globe): not only at the nodes, which sit
  // on the centreline. Per plant, a leaf-spot style:
  //   edges   along both silhouettes, pointing out
  //   scatter all over the face
  //   crown   only near the top of each stem, or on the youngest pads
  //   mixed   one at each node, the rest on the edges and the face
  // t is where along the segment (0 base, 1 node), f where across it (-1 one edge, 0 middle, 1 the other).
  const leafSpot = pickW({ edges: 1.2, scatter: 1, crown: 0.8, mixed: 1.5 }, R('leafSpot'));
  const leafDens = 0.6 + 0.8 * R('leafDens');
  function bodyLeaves(s, path, L, W, u, birth, lpx, leafK) {
    if (lpx <= 0 || (leafSpot === 'crown' && u < 0.6)) return;
    const n = Math.max(1, Math.min(s.shape ? 3 : 4, Math.round((L + W) / (Math.max(lpx, 7) * 1.5) * leafDens)));
    for (let q = 0; q < n; q++) {
      const r = k => R(path + ':bl' + q + k);
      let t = leafSpot === 'crown' ? 0.55 + 0.4 * r('t') : (s.shape ? 0.4 + 0.55 * r('t') : 0.15 + 0.8 * r('t')), f;   // on a pad or globe, not down by the soil
      const size = lpx * leafK * (0.75 + 0.4 * r('ls'));
      // a leaf too big for the face goes to an edge: big leaves stacked down the middle make a green stripe
      let edge = leafSpot === 'edges' || (leafSpot !== 'scatter' && r('e') < 0.5) || size > W * 0.55;
      if (leafSpot === 'mixed' && q === 0 && !edge) { t = s.shape ? 0.9 : 1; f = (r('f') - 0.5) * 0.8; edge = false; }
      else f = edge ? (r('s') < 0.5 ? -1 : 1) * (0.88 + 0.1 * r('f')) : (r('f') - 0.5) * 1.5;
      let a = LEAF_ANG[P.langle] * (0.8 + 0.4 * r('a'));
      if (edge) a = Math.max(a, 0.9);   // an edge leaf points out, not back along the body
      const c = Math.max(-1, Math.min(1, f * 1.1));
      const projA = Math.atan2(c * Math.sin(a), Math.cos(a)) + (r('j') - 0.5) * 0.4;
      const projL = Math.sqrt(Math.cos(a) ** 2 + (c * Math.sin(a)) ** 2);
      // edge leaves grow from behind the silhouette (their base is hidden), face leaves sit on top
      leaves.push({ seg: s.id, t, f, rel: projA, len: size * Math.max(0.6, projL), wid: size, birth: birth + DUR * (0.4 + 0.6 * t), front: !edge,
                    shade: Math.floor(r('sh') * 3), stalk: 0 });
    }
  }
  // armature on a pad, globe or caudex body
  const armsOnBlob = (sg, path, na, birth) => {
    if (armType === 'none') return;
    const type = { hooks: 'hook', prickles: 'prickle', thorns: 'thorn', spines: 'spine' }[armType];
    for (let q = 0; q < na; q++) {
      const key = path + ':pa' + q;
      arms.push({ seg: sg.id, t: 0.15 + 0.75 * R(key + 't'), side: R(key + 's') < 0.5 ? -1 : 1, type, birth, pad: true, v: R(key + 'v') });
    }
  };
  // ---- sub-form builders -------------------------------------------------
  const cx = CW / 2 + (R('cx') - 0.5) * 16;
  const zone = { low: u => u < 0.55, even: u => u > 0.12, high: u => u > 0.5, 'one side': u => u > 0.12 }[clean(P.place)];
  const base = { parent: -1, parentAbs: UP, y: GROUND, birth: 0, order: 0, gtrop: 0.2, pattern: P.pattern, branchZone: zone, squash: P.squash, rosetteEnd: 0.62, boltDelay: 0 };
  const N = Math.round(10 * nodeK);
  const f = P.form;
  // ---- body genes: per-plant continuous shape values, so plants of one sub-form differ in proportion and gesture.
  // They come from the shape-gene seed: siblings share them, like the fleshy shape genes.
  const genes = {};
  const bg = (k, lo, hi) => (genes[k] = lo + (hi - lo) * RG('body:' + k));
  const bgi = (k, lo, hi) => (genes[k] = lo + Math.floor((hi - lo + 1) * RG('body:' + k)));
  const links = [];   // fused crossings and rungs: drawn as short stems between two nodes
  const rootsAt = []; // where the plant meets the soil: RootPlan grows roots at each spot
  let stilt = null, pod = null; // the hub of a stilt plant, the organ of a lantern: roots leave from there too
  const endOf = id => { const s = segs[id]; return [s.bx + Math.cos(s.ang) * s.len, s.by + Math.sin(s.ang) * s.len]; };
  const axisSegs = last => last < 0 ? [] : segs.filter(s => s.axis === segs[last].axis && !s.stub);
  // an axis along a given polyline: heading and length per node come from the points
  const polyAxis = (pts, o) => axis({ ...base, squash: 'none', pattern: 'leader', branchZone: () => false, ...o, x: pts[0][0], y: pts[0][1], nodes: pts.length - 1, inter: 1,
    headFn: i => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]), lenFn: i => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) });
  const bez = (a, c, b, n) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n, q = 1 - t; return [q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]]; });
  const softCurve = ['kinked', 'zig-zag', 'S-wave', 'lean'].includes(curve) ? curve : 'straight';
  const stoutF = { slender: 0.7, medium: 1, stout: 1.45 }[P.stout];
  const sgn = j => (j % 2 ? 1 : -1);
  // these plans have no squashed stretch of their own (a lantern asks for one on its leaf rosette only)
  if (['mat', 'fountain', 'tentacle', 'net', 'ladder', 'spring', 'lantern', 'periscope'].includes(f)) base.squash = 'none';

  if (f === 'tree') {
    const m = RG('body:multiTrunk') < 0.18 ? 2 + Math.floor(RG('body:multiN') * 2) : 1; genes.trunks = m;
    const bare = bg('bareTrunk', 0.12, 0.55), crown = bg('crownSpread', 0.6, 1.5), tall = bg('height', 0.7, 1.15), lean = bg('lean', -0.18, 0.18);
    const n = P.pattern === 'fork' ? Math.round(N * 0.45) : N;
    for (let j = 0; j < m; j++) {
      const dd = m === 1 ? lean : lean + (j / (m - 1) - 0.5) * 0.5, hk = j ? 0.65 + 0.3 * R('th' + j) : 1;
      axis({ ...base, x: cx + (m === 1 ? 0 : (j / (m - 1) - 0.5) * 6), heading: UP + dd, nodes: Math.max(3, Math.round(n * hk)), inter: H * tall * (P.pattern === 'fork' ? 0.45 : 0.8) / n,
             path: 'trunk' + (j || ''), mains: m, bareBelow: bare, branchLen: crown, target: () => UP + dd * 0.6, branchZone: u => zone(u) && u > bare });
    }
  } else if (f === 'shrub' || f === 'upright') {
    const m = f === 'shrub' ? bgi('stems', 2, 8) : bgi('stems', 1, 4);
    const spread = f === 'shrub' ? bg('spread', 0.4, 1.5) : bg('spread', 0.2, 0.9), ragged = bg('ragged', 0, 0.6), prof = bg('outerTaller', -0.5, 0.5);
    const tall = bg('height', 0.7, 1.2), bow = bg('bowOut', 0.2, 1.1);
    for (let j = 0; j < m; j++) {
      const t = m === 1 ? 0 : j / (m - 1) - 0.5, dd = t * spread + (R('st' + j) - 0.5) * 0.25;
      const lk = tall * (1 - ragged * R('stn' + j)) * (1 + prof * (Math.abs(t) * 2 - 0.5));
      axis({ ...base, x: cx + dd * 8, heading: UP + dd, nodes: Math.max(2, Math.round(N * lk)), inter: H * 0.85 / N, path: 'stem' + j, mains: m, side: dd >= 0 ? 1 : -1,
             target: u => UP + dd * (1 - u) * bow });
    }
  } else if (f === 'palm-like') {
    const m = RG('body:clump') < 0.25 ? 2 + Math.floor(RG('body:clumpN') * 2) : 1; genes.trunks = m;
    const tall = bg('height', 0.6, 1.15), lean = bg('lean', -0.25, 0.25), crownK = bg('crownLeaf', 0.8, 1.35);
    for (let j = 0; j < m; j++) {
      const hk = j ? 0.45 + 0.4 * R('ph' + j) : 1, dd = lean + (m === 1 ? 0 : (j / (m - 1) - 0.5) * 0.6);
      axis({ ...base, x: cx + (m === 1 ? 0 : (j / (m - 1) - 0.5) * 8), heading: UP + dd, nodes: Math.round((N + 4) * hk), inter: H * tall * 0.9 / (N + 4), path: 'trunk' + j, mains: m,
             squash: P.squash, branchZone: () => false, leafK: crownK, target: () => UP + dd * 0.5 });
    }
  } else if (f === 'creeping') {
    const lenL = bg('runLeft', 0.35, 1.1), lenR = bg('runRight', 0.35, 1.1), rise = bg('rise', -0.35, 0.1), shoots = bg('shoots', 0.6, 1.8);
    for (const sd of [-1, 1]) {
      const lk = sd < 0 ? lenL : lenR, nn = Math.max(3, Math.round(N * 1.1 * lk));
      axis({ ...base, x: cx + sd * 2, heading: sd > 0 ? -0.25 + rise : Math.PI + 0.25 - rise, nodes: nn, inter: (BW * 0.42) / (N * 1.1), path: 'creep' + sd, mains: 2, side: sd,
             target: () => (sd > 0 ? -0.15 + rise * 0.5 : Math.PI + 0.15 - rise * 0.5), gtrop: 0.25, branchZone: () => true, branchK: 1.3 * shoots,
             branchTarget: () => () => UP, branchGtrop: 0.3 });
    }
  } else if (f === 'rosette' || f === 'tuft' || f === 'bulb' || f === 'leaf rosette') {
    const nR = f === 'tuft' ? bgi('leaves', 3, 8) : bgi('leaves', 5, 16);
    const stalkN = f === 'leaf rosette' ? 0 : 3 + Math.floor(R('stalk') * 3);
    const stalkH = bg('stalkHeight', 0.5, 1.4), extra = f === 'leaf rosette' ? 0 : bgi('extraStalks', 0, 2), leafK = bg('leafSize', 0.8, 1.3);
    const n = nR + stalkN, rosetteEnd = stalkN ? (nR - 0.5) / (n - 1) : 1.01;
    axis({ ...base, x: cx, heading: UP, nodes: n, inter: H * stalkH / Math.max(1, stalkN + 1), path: 'rosette', squash: 'base', rosetteEnd, boltDelay: 0.25, mains: 1 + extra,
           bud: stalkN > 0, scape: f === 'bulb', leafK: leafK * (f === 'tuft' ? 1.8 : f === 'bulb' ? 1.3 : 1), leavesPerNode: f === 'tuft' ? Math.max(3, lpn) : lpn, branchZone: () => false, kind: f === 'leaf rosette' ? 'herbaceous' : undefined });
    for (let j = 0; j < extra; j++) {   // more flower stalks from the same crown, younger and shorter
      const dd = sgn(j) * (0.2 + 0.35 * R('xs' + j));
      axis({ ...base, x: cx + sgn(j), heading: UP + dd, nodes: stalkN, inter: H * stalkH * (0.55 + 0.35 * R('xh' + j)) / (stalkN + 1), path: 'scape' + j, mains: 1 + extra, kind: 'herbaceous', squash: 'none',
             birth: PL * (nR + 3 + j * 2), noLeaves: f === 'bulb', leafK: 0.3, bud: true, pattern: 'leader', branchZone: () => false, target: () => UP + dd * 0.5 });
    }
  } else if (f === 'mat') {
    const m = bgi('runners', 2, 4), lenK = bg('runLength', 0.6, 1.3);
    for (let j = 0; j < m; j++) {
      const sd = sgn(j), hd = j < 2 ? (sd > 0 ? 0 : Math.PI) : (sd > 0 ? -0.35 : Math.PI + 0.35);
      axis({ ...base, x: cx, heading: hd, nodes: Math.max(3, Math.round(7 * lenK * (j < 2 ? 1 : 0.6))), inter: BW * 0.075, path: 'run' + j, side: sd, runner: true, pinned: true, mains: m,
             target: () => hd, gtrop: 0.8, noLeaves: true });
    }
  } else if (f === 'climber') {
    const m = bgi('vines', 1, 3), amp = bg('wander', 0.25, 1.0), freq = bg('wanderFreq', 5, 13), tall = bg('height', 0.8, 1.25);
    for (let j = 0; j < m; j++) {
      const dd = m === 1 ? 0 : (j / (m - 1) - 0.5) * 0.7;
      axis({ ...base, x: cx + dd * 10, heading: UP + dd, nodes: Math.round(N * 2.2 * (j ? 0.6 + 0.35 * R('vl' + j) : 1)), inter: H * 1.15 * tall / (N * 2.2), path: 'vine' + (j || ''), mains: m,
             climb: true, climbAmp: amp, climbFreq: freq, pinned: true, gtrop: 0.3, branchK: 0.35, branchZone: u => u > 0.15, branchGtrop: 0.1, target: u => UP + dd * (1 - u) });
    }
  } else if (f === 'column' || f === 'candelabra') {
    const m = f === 'column' && R('clump') < 0.4 ? 2 + Math.floor(R('clumpN') * 3) : 1;
    const n = 5 + Math.floor(R('cn') * 3);
    const w0 = H * (0.16 + 0.1 * R('cw')) * { slender: 0.7, medium: 1, stout: 1.45 }[P.stout];
    const G = rollGene(RG, 'colG', P, 'col');
    const ang = clean(P.angle), plc = clean(P.place);
    const brA = { steep: 0.75, spreading: 1.15, flat: 1.45, drooping: 1.5, 'curl back': 1.5 }[ang];
    const brZ = { low: u => u > 0.12 && u < 0.45, even: u => u > 0.25 && u < 0.8, high: u => u > 0.5 && u < 0.85, 'one side': u => u > 0.25 && u < 0.8 }[plc];
    const brT = bs => {
      const sideA = bs > 0 ? 0 : Math.PI, down = bs > 0 ? 0.7 : Math.PI - 0.7;
      if (ang === 'steep') return () => UP;
      if (ang === 'drooping') return u => u < 0.35 ? down : UP;
      if (ang === 'curl back') return u => u < 0.45 ? (bs > 0 ? 1.2 : Math.PI - 1.2) : UP;
      if (ang === 'flat') return u => u < 0.4 ? sideA : UP;
      return u => u < 0.2 ? (bs > 0 ? -0.1 : Math.PI + 0.1) : UP;
    };
    for (let j = 0; j < m; j++) {
      // a clump: stems of different heights and girths, leaning out from a shared base
      const sd = j % 2 ? 1 : -1, d = j === 0 ? (R('c0') - 0.5) * 0.15 : sd * (0.12 + 0.3 * R('cd' + j));
      const w = w0 * (j === 0 ? 1 : 0.55 + 0.4 * R('cwj' + j)), hh = H * (j === 0 ? 1 : 0.4 + 0.45 * R('ch' + j));
      axis({ ...base, x: cx + (j === 0 ? 0 : sd * w0 * (0.25 + 0.2 * R('cx' + j))), heading: UP + d, nodes: n, inter: (hh - w / 2) / n, path: 'col' + j, mains: m, wFix: w,
             side: d >= 0 ? 1 : -1, target: u => UP + d * (0.6 - 0.4 * u), gtrop: 0.12, sideOnly: true, branchK: f === 'candelabra' ? 1.1 : depth > 0 ? 0.7 : 0, branchZone: brZ, branchAngle: brA,
             branchTarget: brT, branchGtrop: ang === 'steep' ? 0.2 : 0.32, gene: jitterGene(G, R, 'col' + j) });
    }
  } else if (f === 'globe') {
    // a cluster of globes: one mother, offsets of different sizes fused at the base; every globe its own shape
    const G = rollGene(RG, 'glbG', P, 'globe');
    const m = 1 + Math.floor(R('gm') * 4), h0 = H * 0.72, W0 = h0 * G.ratio;
    for (let j = 0; j < m; j++) {
      const sd = j % 2 ? 1 : -1, sf = j === 0 ? 1 : 0.4 + 0.35 * R('gs' + j), gene = jitterGene(G, R, 'glb' + j);
      const hh = h0 * sf, W = hh * gene.ratio, d = j === 0 ? (R('g0') - 0.5) * 0.2 : sd * (0.35 + 0.45 * R('gd' + j));
      const off = j === 0 ? 0 : sd * (W0 * 0.3 + W * 0.2 + (j > 2 ? W0 * 0.2 : 0));
      const lean = { lean: 0.25, arching: 0.4 }[clean(P.curve)] || 0;
      const sg = addSeg({ parent: -1, rel: d + lean * sd, len: hh, birth: j * PL * 4, kind: 'fleshy', axis: 2000 + j, order: 0, u: 0, bx: cx + off, by: GROUND + 1,
                          shape: 'pad', wFix: W, wn: 1, gene });
      armsOnBlob(sg, 'glb' + j, 4 + Math.floor(R('glb' + j + ':na') * 6), j * PL * 4);
      bodyLeaves(sg, 'glb' + j, hh, W, 1, j * PL * 4, leafPx, 1);
    }
  } else if (f === 'pads') {
    // Body plan → pads:  stoutness = fatness, taper = where a pad is widest, curve = how pads bend,
    // branching = leader (a pad per rim spot) / relay (one pad at a time, zig-zag) / fork (equal pads at the tip),
    // leaves per node = how many pads grow from one pad, placement = where on the rim,
    // branch angle = how the new pads point, rhythm = how pad size changes up the plant.
    const G = rollGene(RG, 'padG', P, 'pad');
    const padL = H * 0.34, maxD = Math.max(1, Math.min(4, depth + 1));
    const ang = clean(P.angle), plc = clean(P.place), pat = P.pattern;
    const sizeK = ord => rhythm === 'lengthening' ? Math.pow(1.08, ord) : rhythm === 'shortening' ? Math.pow(0.72, ord) : rhythm === 'long-short' ? (ord % 2 ? 0.62 : 1.15) : Math.pow(0.86, ord);
    const pad = (parent, parentAbs, x, y, hd, ord, birth, path, att) => {
      if (segs.length > 120) return;
      const gene = jitterGene(G, R, path);
      if (curve === 'zig-zag' && ord % 2) gene.bend = -gene.bend;
      const L = padL * sizeK(ord) * (0.8 + 0.4 * R(path + ':L'));
      const W = L * gene.ratio;
      const s = addSeg({ parent, rel: parent < 0 ? hd - UP : wrapA(hd - parentAbs), len: L, birth, kind: 'fleshy', axis: 1000 + segs.length, order: ord, u: 0, bx: x, by: y,
                         shape: 'pad', wFix: W, wn: 1, att, gene });
      armsOnBlob(s, path, 2 + Math.floor(R(path + ':na') * 3), birth);
      bodyLeaves(s, path, L, W, (ord + 1) / maxD, birth, leafPx, 1);   // crown style: leaves on the youngest pads only
      if (ord + 1 >= maxD) return;
      const k = pat === 'relay' ? 1 : pat === 'fork' ? +clean(P.arms) : { 1: 1 + Math.floor(R(path + ':k') * 1.9), 2: 2, 3: 2 + Math.floor(R(path + ':k') * 1.9), 6: 3 + Math.floor(R(path + ':k') * 2.9) }[lpn];
      for (let j = 0; j < k; j++) {
        // where on the rim: t along the pad, f across it (-1 one edge, 1 the other)
        let t, f;
        const spread = k === 1 ? 0 : j / (k - 1) - 0.5;
        if (pat === 'fork') { t = 0.86 + 0.08 * R(path + ':t' + j); f = spread * 0.9; }
        else if (pat === 'relay') { t = 0.72 + 0.18 * R(path + ':t' + j); f = (ord % 2 ? 1 : -1) * (0.45 + 0.35 * R(path + ':f')); }
        else if (plc === 'even') { t = 0.4 + 0.5 * R(path + ':t' + j); f = (k === 1 ? (R(path + ':f') < 0.5 ? -1 : 1) : Math.sign(spread) || 1) * (0.7 + 0.25 * R(path + ':f' + j)); }
        else if (plc === 'low') { t = 0.25 + 0.3 * R(path + ':t' + j); f = (k === 1 ? (R(path + ':f') < 0.5 ? -1 : 1) : Math.sign(spread) || 1) * (0.75 + 0.2 * R(path + ':f' + j)); }
        else { t = 0.78 + 0.14 * R(path + ':t' + j); f = k === 1 ? (R(path + ':lat') - 0.5) * 0.7 : spread * 1.1; }
        if (plc === 'one side') f = oneSide * Math.abs(f || 0.5);
        t -= Math.abs(f) * 0.1;
        const sg = Math.sign(f) || 1;
        // how the new pad points
        let nh = hd + f * ({ steep: 0.6, spreading: 1.4, flat: 2.0, drooping: 2.4, 'curl back': 2.8 }[ang]) + (R(path + ':a' + j) - 0.5) * 0.5;
        if (ang === 'steep') nh += wrapA(UP - nh) * 0.6;
        else if (ang === 'spreading') nh += wrapA(UP - nh) * 0.4;
        else if (ang === 'drooping') nh += wrapA((sg > 0 ? 0.9 : Math.PI - 0.9) - nh) * 0.5;
        const ca = Math.cos(hd), sa = Math.sin(hd), hw = blobHalf(s, t, sg, W) * Math.abs(f);
        const bx = x + ca * L * t - sa * hw * sg, by = y + sa * L * t + ca * hw * sg;
        if (by < CEIL + 12) continue;
        if (by + Math.sin(nh) * L * 0.8 > GROUND - 2) nh += wrapA(UP - nh) * 0.7;   // never into the soil
        pad(s.id, hd, bx, by, nh, ord + 1, birth + PL * (3 + j), path + '/' + j, { t, f });
      }
    };
    const d0 = dir === 'sideways then up' ? oneSide * 0.9 : dir === 'down then up' ? oneSide * 1.25 : 0;
    pad(-1, UP, cx, GROUND + 1, UP + d0 + (R('pa') - 0.5) * 0.3, 0, 0, 'pad');
  } else if (f === 'caudex') {
    const cw = H * (0.45 + 0.2 * R('cdw')), ch = cw * 0.75;
    const b = addSeg({ parent: -1, rel: (R('cdr') - 0.5) * 0.3, len: ch, birth: 0, kind: 'fleshy', axis: 0, order: 0, u: 0, bx: cx, by: GROUND + ch * 0.15, shape: 'caudex', wFix: cw,
                      gene: jitterGene(rollGene(RG, 'cdG', P, 'caudex'), R, 'cd') });
    const m = bgi('stems', 1, 5), spread = bg('spread', 0.4, 1.4);
    for (let j = 0; j < m; j++) {
      const d = m === 1 ? 0 : (j / (m - 1) - 0.5) * spread;
      axis({ ...base, parent: b.id, parentAbs: UP, x: cx, y: GROUND + ch * 0.15 - ch, heading: UP + d, nodes: Math.round(N * 0.8), inter: H * 0.9 / N, birth: PL * 3,
             path: 'cst' + j, mains: m, kind: 'woody', side: d >= 0 ? 1 : -1, target: u => UP + d * (1 - u) });
    }
  } else if (f === 'arch') {
    // Stems arc over and root where their tips touch the soil, then arc again: a chain of loops.
    // Once grown, an arch is held at both ends: it stays put when touched; its upright shoots still sway.
    const M = bgi('arches', 2, 5), rK = bg('archSize', 0.25, 0.5), turn = bg('archTightness', 3.2, 7), decay = bg('archShrink', 0.6, 0.95);
    const shootK = bg('shoots', 0.15, 0.9), shootL = bg('shootLength', 0.2, 0.7), both = RG('body:archBoth') < 0.4;
    const sd = oneSide;
    let x0 = cx - sd * BW * bg('startOffset', 0.1, 0.3), sc = 1, birth0 = 0;
    rootsAt.push({ x: x0, birth: 0 });
    for (let j = 0; j < M; j++) {
      const r = H * rK * sc * (0.85 + 0.3 * R('ar' + j)), n = Math.max(5, Math.round(N * 0.8 * sc)), L = Math.PI * r * 1.1 / n, tj = turn * (0.85 + 0.3 * R('at' + j));
      const last = axis({ ...base, x: x0, heading: UP + sd * 0.2, nodes: n * 2, inter: L, path: 'arch' + j, mains: M + (both ? 1 : 0), side: sd, dive: true, stopAtSoil: true, anchored: true,
                          gtrop: 0.5, birth: birth0, curve: softCurve, target: u => UP + sd * Math.min(2.7, tj * u), bareBelow: 0.1,
                          branchZone: u => u > 0.08 && u < 0.45, branchTarget: () => () => UP, branchGtrop: 0.3, branchK: shootK, branchLen: shootL });
      if (last < 0) break;
      const [ex, ey] = endOf(last);
      if (ey < GROUND - 3) break;
      rootsAt.push({ x: ex, at: last });
      if (j === 0 && both && (sd > 0 ? rootsAt[0].x - WALL : CW - WALL - rootsAt[0].x) > 1.8 * r) {
        const lb = axis({ ...base, x: rootsAt[0].x, heading: UP - sd * 0.2, nodes: n, inter: L * 0.8, path: 'archB', mains: M + 1, side: -sd, dive: true, stopAtSoil: true, anchored: true,
                          gtrop: 0.5, birth: PL * 3, curve: softCurve, target: u => UP - sd * Math.min(2.7, tj * u), bareBelow: 0.1, branchZone: () => false });
        if (lb >= 0 && endOf(lb)[1] >= GROUND - 3) rootsAt.push({ x: endOf(lb)[0], at: lb });
      }
      if (ex < WALL + 10 || ex > CW - WALL - 10) break;
      x0 = ex; sc *= decay; birth0 = segs[last].birth + PL * 2;
    }
  } else if (f === 'stilt') {
    // A trunk lifted on stilt roots. It starts as a thin stem from the soil, which stays thin; the trunk thickens from the hub up, and its roots
    // (grown and drawn by RootPlan) come out there one after another and take the weight. The first stem is stiff, so the trunk stays seated.
    const k = bgi('propRoots', 4, 9), hub = bg('hubHeight', 0.14, 0.42), spreadK = bg('propSpread', 0.15, 1), tall = bg('height', 0.75, 1.15);
    const bare = bg('bareTrunk', 0.15, 0.5), crown = bg('crownSpread', 0.6, 1.4), hh = H * hub, hx = cx + (R('hx') - 0.5) * 4;
    const foot = axis({ ...base, x: hx, heading: UP, nodes: 3, inter: hh / 3, path: 'foot', mains: 2, kind: 'woody', pattern: 'leader', squash: 'none', curve: 'straight', branchZone: () => false, noLeaves: true, noArms: true, anchored: true, noLoad: true });
    rootsAt.push({ x: hx, birth: 0 });
    if (foot >= 0) {
      const [tx, ty] = endOf(foot), first = segs.length;
      axis({ ...base, parent: foot, parentAbs: segs[foot].ang, x: tx, y: ty, heading: UP, nodes: N, inter: (H * tall - hh) * 0.82 / N, path: 'trunk', mains: k + 1, birth: segs[foot].birth + PL,
             bareBelow: bare, branchZone: u => zone(u) && u > bare, branchLen: crown });
      stilt = { x: tx, y: ty, n: k, spread: spreadK, trunk: first };
    }
  } else if (f === 'fountain') {
    // A stem rises, then breaks into thin threads that arch back down. Body genes: stem height, how many threads,
    // how long and how ragged, how hard they droop, how wide they fan, from how many nodes, which side is heavier.
    const fH = bg('stemHeight', 0.2, 0.8), m0 = bgi('threads', 4, 14), thL = bg('threadLength', 0.5, 1.5), rag = bg('ragged', 0, 0.8);
    const droop = bg('droop', 0.12, 0.55), fan = bg('fan', 1.2, 3.1), tiers = bgi('tiers', 1, 3), prof = bg('outerLonger', -0.6, 0.6), asym = bg('lopsided', -0.5, 0.5);
    const n0 = 3 + Math.floor(R('fn') * 3);
    const last = axis({ ...base, x: cx, heading: UP, nodes: n0 + tiers - 1, inter: H * fH / n0, path: 'fount', kind: 'herbaceous', pattern: 'leader', branchZone: () => false, noLeaves: true,
                        wFix: tipW('herbaceous', 0) * 2.2 * stoutF, curve: 'straight' });
    const stem = axisSegs(last);
    for (let tI = 0; tI < tiers && stem.length; tI++) {
      const sg = stem[stem.length - 1 - Math.min(tI, stem.length - 1)], [x, y] = endOf(sg.id), m = Math.max(2, Math.round(m0 * (tI ? 0.6 : 1)));
      for (let j = 0; j < m; j++) {
        const t = m === 1 ? 0 : j / (m - 1) - 0.5, dd = t * fan * (tI ? 0.8 : 1) + asym * 0.6 + (R('fa' + tI + '.' + j) - 0.5) * 0.35, sd = dd >= 0 ? 1 : -1;
        const lk = thL * (1 - rag * R('fl' + tI + '.' + j)) * (1 + prof * (Math.abs(t) * 2 - 0.5)) * (1 + (asym * sd > 0 ? 0.6 : -0.4) * Math.abs(asym)) * (tI ? 0.7 : 1);
        const nn = Math.max(3, Math.round(8 * lk)), down = 0.9 + 0.65 * R('fd' + tI + '.' + j);
        axis({ ...base, main: 'fount', parent: sg.id, parentAbs: sg.ang, x, y, heading: UP + dd, nodes: nn, inter: H * 0.1, order: 1, birth: sg.birth + PL * (1 + j * 0.3),
               path: 'th' + tI + '.' + j, side: sd, gtrop: droop * (0.8 + 0.4 * R('fg' + tI + '.' + j)), kind: 'herbaceous', pattern: 'leader', curve: softCurve,
               target: () => (sd > 0 ? down : Math.PI - down), branchZone: () => false, bud: R('fb' + tI + '.' + j) < 0.35, dive: true });
      }
    }
  } else if (f === 'tentacle') {
    // A few thick soft stems with no clear top; their tips curl and search. Leaves only at the foot.
    const m = bgi('tentacles', 2, 7), lenK = bg('length', 0.7, 1.6), rag = bg('ragged', 0, 0.6), curl = bg('curl', 0.1, 0.8);
    const sway = bg('sway', 0.2, 1.1), freq = bg('swayFreq', 0.8, 2.6), splay = bg('splay', 0.6, 2.2), thick = bg('thickness', 0.6, 1.5), foot = bg('leafyFoot', 0.05, 0.3);
    const wT = Math.max(3, H * 0.075 * stoutF * thick);
    for (let j = 0; j < m; j++) {
      const t = m === 1 ? 0 : j / (m - 1) - 0.5, dd = t * splay + (R('td' + j) - 0.5) * 0.4, sd = dd >= 0 ? 1 : -1, ph = R('tp' + j) * 6.28;
      const n = 7 + Math.floor(R('tn' + j) * 5), lk = lenK * (1 - rag * R('th' + j));
      axis({ ...base, x: cx + dd * 4, heading: UP + dd * 0.5, nodes: n, inter: H * lk / n, path: 'ten' + j, mains: m, side: sd, kind: 'herbaceous',
             wFix: wT * (0.7 + 0.5 * R('tw' + j)), wTaper: 0.75, pattern: 'leader', curve: 'straight', gtrop: 0.3, tipCurl: curl * (0.7 + 0.6 * R('tc' + j)),
             target: u => UP + dd * (0.3 + 0.6 * u) + sway * Math.sin(u * Math.PI * freq + ph), branchZone: () => false, bareAbove: foot, leafK: 0.7 });
    }
  } else if (f === 'net') {
    // Several vines climb and wander; where two touch they fuse, weaving a net on the back wall.
    const m = bgi('vines', 2, 6), amp = bg('wander', 0.6, 1.7), spread = bg('spread', 0.6, 2), fuse = bg('fuseDistance', 5, 12), tall = bg('height', 0.75, 1.2);
    const nn = Math.round(N * 2), ax = [];
    for (let j = 0; j < m; j++) {
      const dd = (j / (m - 1) - 0.5) * spread * (0.8 + 0.4 * R('nd' + j));
      const last = axis({ ...base, x: cx + dd * 10, heading: UP + dd, nodes: Math.round(nn * (0.7 + 0.3 * R('nl' + j))), inter: H * 1.1 * tall / nn, path: 'net' + j, mains: m, side: dd >= 0 ? 1 : -1,
                          climb: true, climbAmp: amp * (0.8 + 0.4 * R('na' + j)), climbFreq: 6 + 6 * R('nf' + j), pinned: true, gtrop: 0.22, target: u => UP + dd * (1 - u) * 0.9,
                          branchK: 0.08, leafK: 0.8, branchZone: u => u > 0.3, branchGtrop: 0.1 });
      ax.push(axisSegs(last));
    }
    const used = new Set();
    for (let a = 0; a < ax.length; a++) for (let b = a + 1; b < ax.length; b++) {
      let lastI = -9;
      for (const sa of ax[a]) for (const sb of ax[b]) {
        if (links.length > 40 || used.has(sa.id) || used.has(sb.id) || sa.u < 0.12 || sa.id - lastI < 3) continue;
        const [x1, y1] = endOf(sa.id), [x2, y2] = endOf(sb.id);
        if (Math.hypot(x1 - x2, y1 - y2) < fuse * SF) { links.push({ a: sa.id, b: sb.id, sag: (R('ns' + sa.id) - 0.5) * 0.5, wk: 0.7 + 0.5 * R('nw' + sa.id) }); used.add(sa.id); used.add(sb.id); lastI = sa.id; }
      }
    }
  } else if (f === 'ladder') {
    // Two vines climb side by side, joined by rungs of fused tendrils. The rails wander partly together, partly
    // on their own (so the gap breathes); rungs come at uneven steps, sag, skew, vary in thickness, sometimes cross or go missing.
    const g = bg('gap', 7, 20) * SF, indep = bg('railFreedom', 0.05, 0.45), every = bg('rungStep', 1.3, 3.5), skew = bg('rungSkew', 0, 1.6);
    const sag = bg('rungSag', 0, 0.6), cross = bg('crossRungs', 0, 0.3), miss = bg('missingRungs', 0, 0.3), tall = bg('height', 0.75, 1.2);
    const nn = Math.round(N * 2), rails = [];
    for (const sd of [-1, 1]) {
      const ph = R('lp' + sd) * 6.28, fq = 3 + 5 * R('lf' + sd), am = indep * (0.6 + 0.8 * R('la' + sd));
      rails.push(axisSegs(axis({ ...base, x: cx + sd * g / 2, heading: UP, nodes: Math.round(nn * (0.9 + 0.15 * R('ln' + sd))), inter: H * 1.1 * tall / nn, path: 'rail' + sd, key: 'rail', mains: 2,
                                 side: 1, climb: true, pinned: true, gtrop: 0.3, branchZone: () => false, leafSide: sd, leavesPerNode: 2, leafK: 0.8,
                                 tgtAdd: u => am * Math.sin(u * fq + ph) })));
    }
    const [A, Bs] = rails, nA = A.length, nB = Bs.length;
    for (let i = 1; i < nA && nB; ) {
      const j = Math.max(0, Math.min(nB - 1, i + Math.round((R('lk' + i) - 0.5) * 2 * skew)));
      const [x1, y1] = endOf(A[i].id), [x2, y2] = endOf(Bs[j].id);
      if (R('lm' + i) >= miss && Math.hypot(x1 - x2, y1 - y2) < g * 2.6) {
        links.push({ a: A[i].id, b: Bs[j].id, sag: (R('ls' + i) - 0.5) * 2 * sag, wk: 0.55 + 0.7 * R('lw' + i) });
        if (R('lx' + i) < cross && i + 1 < nA && j + 1 < nB) links.push({ a: A[i + 1].id, b: Bs[j].id, sag: (R('ls2' + i) - 0.5) * sag, wk: 0.5 + 0.4 * R('lw2' + i) });
      }
      i += Math.max(1, Math.round(every * (0.5 + R('le' + i))));
    }
  } else if (f === 'balloon stack') {
    // Round bodies stacked, each smaller than the last; now and then a bud balloon on the side.
    const G = rollGene(RG, 'balG', P, 'globe'); G.ratio = Math.max(0.95, G.ratio);
    const n = bgi('balloons', 2, 7), h0 = H * bg('baseSize', 0.3, 0.58), dec = bg('shrink', 0.6, 0.93), wob = bg('wobble', 0.1, 0.55), budP = bg('buds', 0, 0.6), off = bg('offCentre', 0.1, 0.8);
    let parent = -1, pAbs = UP, hd = UP + (R('b0') - 0.5) * 0.2, birth = 0;
    const lean = { lean: 0.15, arching: 0.25 }[curve] || 0, zz = curve === 'zig-zag' ? 0.35 : 0, sdB = oneSide;
    for (let j = 0; j < n; j++) {
      const L = h0 * Math.pow(dec, j) * (0.85 + 0.3 * R('bl' + j)), gene = jitterGene(G, R, 'bal' + j), W = L * gene.ratio;
      const s = addSeg({ parent, rel: parent < 0 ? hd - UP : wrapA(hd - pAbs), len: L, birth, kind: 'fleshy', axis: 3000 + j, order: 0, u: 0, bx: cx, by: GROUND + 1,
                         shape: 'pad', wFix: W, wn: 1, gene, att: parent < 0 ? undefined : { t: 0.9, f: (R('bf' + j) - 0.5) * off } });
      armsOnBlob(s, 'bal' + j, 3 + Math.floor(R('bal' + j + ':na') * 4), birth);
      bodyLeaves(s, 'bal' + j, L, W, (j + 1) / n, birth, leafPx, 1);
      if (j > 0 && R('bs' + j) < budP) {
        const sd = R('bss' + j) < 0.5 ? -1 : 1, Ls = L * (0.3 + 0.3 * R('bsz' + j)), gs = jitterGene(G, R, 'bud' + j);
        addSeg({ parent: s.id, rel: sd * (0.8 + 0.6 * R('bsa' + j)), len: Ls, birth: birth + PL * 3, kind: 'fleshy', axis: 3100 + j, order: 1, u: 0, bx: cx, by: GROUND, shape: 'pad', wFix: Ls * gs.ratio, wn: 1, gene: gs,
                 att: { t: 0.35 + 0.35 * R('bst' + j), f: sd * 0.85 } });
      }
      parent = s.id; pAbs = hd; birth += PL * 4;
      hd = wrapA(hd + sdB * lean + (j % 2 ? 1 : -1) * zz + (R('bh' + j) - 0.5) * wob);
    }
  } else if (f === 'spring') {
    // A stem coiled like a spring: loops that advance along an axis. Growth direction sets the axis:
    // up = a standing spring, sideways = lying on the soil (rooting where its loops touch down), down then up = leaning.
    // Fleshy, woody and soft stems can all coil. No two loops match: each has its own size, spacing and roundness, blended
    // smoothly into the next, while the coil as a whole swells or tapers and its axis wanders.
    const lying = dir === 'sideways then up', tilt = dir === 'down then up' ? oneSide * bg('tilt', 0.35, 0.8) : 0, sd = oneSide;
    const room = lying ? BW - 24 : Math.min(Math.max(H * 1.2, 70), GROUND - CEIL - 14);
    let b = Math.max(7, room * bg('loopSize', 0.08, 0.18)), T = bgi('turns', 2, 5);
    const pitch = bg('pitch', 0.22, 0.6), a = b * pitch, vSize = bg('loopVariety', 0.2, 0.55), vGap = bg('spacingVariety', 0.2, 0.7), swell = bg('swell', -0.45, 0.45);
    const wander = lying ? 0 : bg('wander', 0.1, 0.6), endPh = bg('lastLoop', 0.3, 0.7);
    while (a * 2 * Math.PI * (T + endPh) + 2 * b > room && T > 2) T--;
    // smooth per-loop noise in -1..1: one value per loop (at its middle), eased into the next
    const loopNoise = (name, u) => { const q = u - 0.5, i = Math.floor(q), e = smooth(q - i), v = n => R('spr:' + name + n) * 2 - 1; return v(i) * (1 - e) + v(i + 1) * e; };
    const per = 12, nPts = T * per + Math.round(per * endPh), pts = [];
    let c0x = 0, c0y = 0;   // the coil's centreline
    for (let k = 0; k <= nPts; k++) {
      const u = k / per, th = u * 2 * Math.PI, along = u / (T + endPh);
      const ax = lying ? (sd > 0 ? 0 : Math.PI) : UP + tilt + wander * loopNoise('axis', u * 0.8) * smooth(u), nx = lying ? UP : ax - sd * Math.PI / 2;
      const bk = b * (1 + vSize * loopNoise('size', u)) * (1 + swell * (along * 2 - 1)), round = 1 + 0.28 * loopNoise('round', u);
      if (k) { const g = loopNoise('gap', u), da = bk * Math.min(0.72, pitch * (1 + vGap * g)) * 2 * Math.PI / per;   // below 1, so a loop stays a loop; big loops take bigger steps
        c0x += Math.cos(ax) * da; c0y += Math.sin(ax) * da; }
      const al = bk * Math.sin(th), si = bk * round * (1 - Math.cos(th));
      pts.push([c0x + Math.cos(ax) * al + Math.cos(nx) * si, c0y + Math.sin(ax) * al + Math.sin(nx) * si]);
    }
    // the tip leaves the last loop along its own curve and turns up gradually
    const tipL = b * bg('tipLength', 0.5, 2), pp = pts[pts.length - 2], lp = pts[pts.length - 1];
    let hT = Math.atan2(lp[1] - pp[1], lp[0] - pp[0]), tx = lp[0], ty = lp[1];
    for (let q = 0; q < 5; q++) { hT += wrapA(UP + tilt * 0.5 - hT) * 0.4; tx += Math.cos(hT) * tipL / 5; ty += Math.sin(hT) * tipL / 5; pts.push([tx, ty]); }
    // seated on the soil: a standing or leaning loop that would dip into it lifts everything from there on
    if (!lying) { const dip = Math.max(0, ...pts.slice(4).map(p => p[1] - pts[0][1] + b * 0.35)); pts.forEach((p, k) => { p[1] -= dip * smooth(k / 6); }); }
    // sized to the case, around its base
    const box = i => { const v = pts.map(p => p[i]); return [Math.min(...v), Math.max(...v)]; };
    const [wx0, wx1] = box(0), [wy0, wy1] = box(1), fitK = Math.min(1, (BW - 24) / (wx1 - wx0), (lying ? GROUND - CEIL - 14 : room) / (wy1 - wy0));
    b *= fitK;
    const midX = (wx0 + wx1) / 2 * fitK, half = (wx1 - wx0) / 2 * fitK, X0 = Math.max(WALL + 12 + half, Math.min(CW - WALL - 12 - half, cx)) - midX, y0 = pts[0][1];
    for (const p of pts) { p[0] = p[0] * fitK + X0; p[1] = GROUND + 1 + (p[1] - y0) * fitK; }
    rootsAt.push({ x: pts[0][0], birth: 0 });
    const w0 = fleshy ? b * 0.47 * stoutF : undefined, chunks = [];
    for (let k = 0; k < pts.length - 1; k += per / 2) chunks.push(pts.slice(k, Math.min(pts.length, k + per / 2 + 1)));
    let parent = -1, pAbs = UP, birth = 0;
    chunks.forEach((chunk, c) => {
      if (chunk.length < 2) return;
      const onSoil = lying && (c + 1) * per / 2 <= T * per;   // a lying coil roots where its loops touch the soil and stays put
      const last = polyAxis(chunk, { parent, parentAbs: pAbs, path: 'spr' + c, mains: chunks.length + 1, kind, wFix: w0 ? w0 * (1 - 0.04 * c) : undefined, noPinch: c > 0, birth, side: sd,
                                     anchored: onSoil, leavesPerNode: 1, leafK: 0.75, branchZone: depth > 0 && !fleshy ? () => true : () => false, branchK: 0.25, branchTarget: () => () => UP, branchGtrop: 0.3, branchLen: 0.5 });
      if (last < 0) return;
      if (onSoil && c % 2 === 1) rootsAt.push({ x: chunk[chunk.length - 1][0], at: last });
      parent = last; pAbs = segs[last].ang; birth = segs[last].birth + PL;
    });
  } else if (f === 'lantern') {
    // The storage organ sits above the soil on a short neck, roots hanging from it into the soil; leaves rise from its top.
    // Neck, organ and roots are stiff once grown: only the leaves and the flower stalk sway.
    const G = rollGene(RG, 'lanG', P, 'globe');
    const neck = H * bg('neck', 0.05, 0.35), L0 = H * bg('organSize', 0.25, 0.5), W = L0 * Math.max(0.8, G.ratio), k = bgi('hangingRoots', 3, 9);
    rootsAt.push({ x: cx, birth: 0 });
    const nk = axis({ ...base, x: cx, heading: UP, nodes: 2, inter: Math.max(1, neck / 2), path: 'neck', mains: k + 4, kind: 'fleshy', wFix: W * 0.28, pattern: 'leader', branchZone: () => false,
                      noLeaves: true, noArms: true, curve: 'straight', anchored: true });
    if (nk >= 0) {
      const [ox, oy] = endOf(nk), rel = (R('lr') - 0.5) * 0.2, oa = segs[nk].ang + rel, body = { len: L0, shape: 'pad', gene: jitterGene(G, R, 'org') };
      const org = addSeg({ parent: nk, rel, len: L0, birth: PL * 3, kind: 'fleshy', axis: 4000, order: 0, u: 0, bx: ox, by: oy, shape: 'pad', wFix: W, wn: 1, gene: body.gene, anchored: true }); pod = org.id;      // its roots: RootPlan
      const nR = bgi('leaves', 4, 12), stalkN = 3 + Math.floor(R('stalk') * 3), n = nR + stalkN;
      axis({ ...base, parent: org.id, parentAbs: oa, att: { t: body.gene.tip === 'notch' ? 0.8 : 0.95, f: 0 }, x: ox, y: oy - L0, heading: UP, nodes: n, inter: H * bg('stalkHeight', 0.3, 0.8) / (stalkN + 1), birth: PL * 5, path: 'rosette', mains: k + 4,
             kind: 'herbaceous', squash: 'base', rosetteEnd: (nR - 0.5) / (n - 1), boltDelay: 0.25, bud: true, scape: true, leafK: bg('leafSize', 0.8, 1.4), branchZone: () => false, pattern: 'leader' });
    }
  } else if (f === 'periscope') {
    // A leafless stalk from the buried organ, topped by one huge leaf; sometimes a few, younger and shorter.
    const m = bgi('stalks', 1, 3), tall = bg('height', 0.55, 1.1), leafK = bg('leafSize', 1.5, 2.8), tiltL = bg('leafTilt', 0.6, 1.7), nod = bg('nod', 0, 0.9), lean = bg('lean', 0, 0.35);
    const S = Math.max(leafPx, LEAF_PX.medium) * leafK * SF;
    for (let j = 0; j < m; j++) {
      const sd = j % 2 ? -oneSide : oneSide, dd = sd * lean * (0.6 + 0.8 * R('pd' + j)), hh = H * tall * (j ? 0.45 + 0.35 * R('ph' + j) : 1);
      const last = axis({ ...base, x: cx + j * sd * 6, heading: UP + dd, nodes: 6, inter: hh / 6, path: 'peri' + j, mains: m, side: sd, kind: 'herbaceous', noLeaves: true,
                          pattern: 'leader', branchZone: () => false, gtrop: 0.3, target: u => UP + dd + sd * nod * Math.max(0, u - 0.6) * 2.5, birth: j * PL * 6 });
      if (last >= 0) {
        const sz = S * (j ? 0.5 + 0.3 * R('ps' + j) : 1);
        leaves.push({ seg: last, rel: sd * tiltL * (0.85 + 0.3 * R('pa' + j)), len: sz, wid: sz, birth: segs[last].birth + DUR, front: true, shade: j % 3, stalk: 0 });
      }
    }
  }
  if (!rootsAt.length) rootsAt.push({ x: cx, birth: 0 });

  while (queue.length) axis(queue.shift());

  schedule({ segs, leaves, arms, buds, rootsAt, links, R, form: f });

  // derived: arrangement name, for the notebook
  let arrangement = P.squash === 'base' || ['rosette', 'tuft', 'bulb', 'leaf rosette'].includes(f) ? 'basal rosette' : P.squash === 'tips' || f === 'palm-like' ? 'tip clusters' :
    lpn === 1 ? 'alternate' : lpn === 2 ? 'opposite' : 'whorled';
  if (f === 'periscope') arrangement = 'one leaf per stalk';
  if (!leaves.length) arrangement = 'none';
  keepAbove(segs);
  return { P, seed, segs, leaves, arms, buds, links, rootsAt, stilt, pod, genes, wTip, stems: plantState.axes, arrangement, cx, sports: sportsFound, maxW: H * 0.28,
           state: { th: new Float32Array(segs.length), om: new Float32Array(segs.length), lth: new Float32Array(leaves.length), lom: new Float32Array(leaves.length), prevAbs: null } };
}

// ---------------------------------------------------------------------------
//  The clock: when each part starts and how long it takes
// ---------------------------------------------------------------------------
// A stem grows at its tip, and the tip moves at a steady pace: a long internode takes longer than a short one. Only the stretch just behind
// the tip (the zone) is still lengthening; a piece that has left it never stretches again. Longer stems have faster tips, but not in full
// proportion. A side branch rests as a bud until the node it sits on is done. A rosette makes its leaves first, then sends up its stalk.
// Works in plant pixels of tip travel, then fits everything between germination (T0) and just before 1.
const T0 = 0.07, T_END = 0.95, SPROUT = 0.05;      // SPROUT: how long a thorn or a rung takes to grow out
function schedule({ segs, leaves, arms, buds, rootsAt, links, R, form }) {
  // rank: the leaf's place in the order of birth, 0..1. What a leaf looks like depends on it, so it must not change with the clock.
  let old = 0; for (const s of segs) old = Math.max(old, s.birth + DUR); for (const l of leaves) old = Math.max(old, l.birth + DUR * 1.4);
  for (const l of leaves) l.rank = T0 + l.birth * ((T_END - T0) / Math.max(old, 0.001));

  const axes = new Map(), runOf = new Map(), runs = [], nb = new Float64Array(segs.length), nd = new Float64Array(segs.length);
  for (const s of segs) if (!s.stub) { if (!axes.has(s.axis)) axes.set(s.axis, []); axes.get(s.axis).push(s); }
  // a stem built in several pieces (the loops of a spring, a trunk on its first stem) has one tip: one run
  for (const [id, list] of axes) {
    const f = list[0], p = f.parent < 0 ? null : segs[f.parent], end = p && !p.shape && !f.shape && axes.get(p.axis).at(-1) === p;
    if (end && p.order === f.order && Math.abs(f.birth - p.birth - PL) < 1e-6 && p.kids.filter(k => !segs[k].stub && segs[k].order === f.order).length === 1) { const r = runOf.get(p.axis); r.push(...list); runOf.set(id, r); f.goesOn = true; }
    else { const r = [...list]; runs.push(r); runOf.set(id, r); }
  }
  const several = ['shrub', 'upright', 'tentacle', 'column', 'tree', 'palm-like', 'climber'].includes(form);      // stems from one foot don't all start at once
  for (const run of runs) {
    const f = run[0], p = f.parent < 0 ? null : segs[f.parent]; let start = 0;
    if (p) start = nb[p.id] + nd[p.id] * (p.shape ? 0.75 : 1) + Math.max(0, (f.birth - p.birth) / PL - 2) * 1.5 + (f.order > p.order && !f.shape ? 2 + 6 * R('wake' + f.id) : 0);
    else if (f.birth > 0) { let a = null; for (const s of segs) if (s.id < f.id && !s.stub && s.birth <= f.birth + 1e-6 && (!a || s.birth >= a.birth)) a = s; if (a) start = nb[a.id] + (f.birth - a.birth > PL * 1.9 ? nd[a.id] * (a.shape ? 0.5 : 1) : 0); }
    else if (several && f !== segs[0]) start = 14 * R('start' + f.id);
    // what each piece costs the tip: its length; the squashed nodes of a rosette or a crown share a time of their own
    const flat = s => !s.shape && s.len <= 0.36, squashed = run.filter(flat).length, len = run.reduce((q, s) => q + (flat(s) ? 0 : s.len), 0), mean = len / Math.max(1, run.length - squashed);
    const each = squashed ? (len > 0 ? len * (flat(f) ? 1.2 : 0.3) : squashed * 3) / squashed : 0, cost = run.map(s => flat(s) ? each : Math.max(s.len, mean * 0.15)), C = cost.reduce((a, b) => a + b, 0);
    const zone = run.length < 2 ? C : Math.max(3 * Math.max(...cost), 0.22 * C, 4), D = 2.2 * Math.pow(C, 0.75), pace = D / (C - cost[cost.length - 1] + zone); let at = start;
    run.forEach((s, i) => { nb[s.id] = at; nd[s.id] = zone * pace; at += cost[i] * pace; });
  }
  let E = 1; for (const s of segs) if (!s.stub) E = Math.max(E, nb[s.id] + nd[s.id]);
  for (const s of segs) if (!s.stub) nd[s.id] = Math.max(nd[s.id], 0.07 * E);      // nothing darts out, however short
  for (const s of segs) if (s.stub) { nb[s.id] = nb[s.parent] + nd[s.parent]; nd[s.id] = 0.06 * E; }
  const ld = 0.22 * E; for (const l of leaves) { const s = segs[l.seg]; l.birth = nb[s.id] + nd[s.id] * (l.birth - s.birth) / DUR; l.dur = ld; }
  E = 0; for (const s of segs) E = Math.max(E, nb[s.id] + nd[s.id]); for (const l of leaves) E = Math.max(E, l.birth + l.dur);
  const k = (T_END - T0) / E, time = x => T0 + x * k;
  for (const s of segs) { s.birth = time(nb[s.id]); s.dur = nd[s.id] * k; }
  for (const l of leaves) { l.birth = time(l.birth); l.dur *= k; }
  const done = i => segs[i].birth + segs[i].dur;
  for (const a of arms) { a.birth = segs[a.seg].birth + segs[a.seg].dur * 0.6; a.dur = SPROUT; }
  for (const b of buds) b.birth = done(b.seg);
  for (const l of links) { l.birth = Math.max(done(l.a), done(l.b)); l.dur = SPROUT; }
  for (const r of rootsAt) r.birth = r.at == null ? T0 : done(r.at);
}

// Stems that would sag into the soil lie along it instead, and at a wall of the case they turn up. What grows from them keeps its own direction and moves along.
// Left alone: whatever starts under the soil (organs, roots), and what dives in on purpose to root (anchored).
function keepAbove(segs) {
  const n = segs.length, ex = new Float32Array(n), ey = new Float32Array(n), turn = new Float32Array(n), abs = new Float32Array(n), body = new Uint8Array(n), FLOOR = GROUND - 1;
  for (let i = 0; i < n; i++) {
    const s = segs[i], p = s.parent; abs[i] = (p < 0 ? UP : abs[p]) + s.rel; body[i] = s.shape || (p >= 0 && body[p]) ? 1 : 0;      // pads and globes hold their parts another way
    const x = p < 0 ? s.bx : ex[p], y = p < 0 ? s.by : ey[p]; let a = abs[i], end = y + Math.sin(a) * s.len;
    if (end > FLOOR && y <= GROUND + 0.5 && !s.anchored && !s.noLoad && !body[i]) {
      const q = Math.max(-1, Math.min(1, (FLOOR - y) / Math.max(s.len, 0.01))), b = Math.asin(q); let t = (Math.cos(a) >= 0 ? b : Math.PI - b) - a; t = Math.atan2(Math.sin(t), Math.cos(t)); turn[i] = t; a += t; end = y + Math.sin(a) * s.len; if (s.ang != null) s.ang += t;
    }
    const X = x + Math.cos(a) * s.len;      // at a wall of the case it turns up along the wall
    if ((X < Walls.left() + 1 || X > Walls.right() - 1) && y <= GROUND + 0.5 && !s.anchored && !s.noLoad && !body[i]) {
      const c = Math.max(-1, Math.min(1, ((X < Walls.left() + 1 ? Walls.left() + 1.5 : Walls.right() - 1.5) - x) / Math.max(s.len, 0.01))), b = -Math.acos(c), t = Math.atan2(Math.sin(b - a), Math.cos(b - a)); turn[i] += t; a += t; end = y + Math.sin(a) * s.len; if (s.ang != null) s.ang += t;
    }
    ex[i] = x + Math.cos(a) * s.len; ey[i] = end;
  }
  for (let i = 0; i < n; i++) segs[i].rel += turn[i] - (segs[i].parent < 0 ? 0 : turn[segs[i].parent]);
}

// ---------------------------------------------------------------------------
//  Growth + pose: current lengths, widths, positions
// ---------------------------------------------------------------------------
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
// A seedling pushes through the soil bent over, its tip hanging, and straightens in the light. How far each piece of the first stem turns for that,
// or null: once it is straight, for bulbs (they send up a straight nose) and for bodies and stems that creep.
const CROOK = { turn: 2.3, over: 9, time: 0.17 };      // how far, over how much of the tip (plant pixels), how long until it is straight
function crook(plant, g, t) {
  const { segs } = plant, f = segs[0]; if (!f || f.shape || f.runner || Math.abs(f.rel) > 0.6 || f.by < GROUND - 6 || plant.gen && plant.gen.type === 'geophyte') return null;
  const H = CROOK.turn * (1 - smooth((t - f.birth - 0.03) / CROOK.time)); if (H <= 0 || t <= f.birth) return null;
  const run = []; for (const s of segs) if (s.axis === f.axis && !s.stub && g[s.id] > 0) run.push(s); const out = new Float32Array(segs.length), sd = f.rel > 0.02 ? 1 : f.rel < -0.02 ? -1 : segs.length % 2 ? 1 : -1; let d = 0;
  for (let k = run.length - 1; k >= 0; k--) { const e = d + run[k].len * g[run[k].id], B = x => Math.max(0, 1 - x / CROOK.over); out[run[k].id] = sd * Math.min(H * (B(d) - B(e)), k ? 1 : 0.22); d = e; } return out;      // the foot stays upright: only what is above it hangs
}
const YOUNG = { woody: [0.5, 0], herbaceous: [0.65, 4], fleshy: [0.45, 0] };      // how thick a new piece is, and after how many times its stretching time it is full (0: when the plant is)
// t: the plant's growth. Lengthening and thickening each follow their own clock (Rhythm), if the plant has one.
function pose(plant, t, physics) {
  const beat = plant.beat, wide = beat ? Rhythm.at(plant, 'thick', t) : t, breath = beat ? Rhythm.breath(plant, t) : 0; if (beat) t = Rhythm.at(plant, 'stem', t);
  const care = plant.care && Care.sync(plant.care) ? plant.care : null;      // what care did to each piece (Care); nothing if it was perfect
  const { segs, P } = plant, n = segs.length;
  const g = new Float32Array(n), area = new Float32Array(n), w = new Float32Array(n);
  const ax = new Float32Array(n), ay = new Float32Array(n), ex = new Float32Array(n), ey = new Float32Array(n), abs = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = smooth((t - segs[i].birth) / segs[i].dur);
  if (care) for (let i = 0; i < n; i++) { const s = segs[i]; if (care.dead[i]) g[i] = 0; s.len = care.len0[i] * (care.keep[i] || s.stub || g[i] <= 0 ? 1 : Care.mean(care, 'len', 'stem', s.birth, s.dur, t)); }
  if (plant.life) Life.hold(plant.life, g);      // branches that dried stopped growing
  // Leonardo: a stem's cross-section = the sum of its children's
  for (let i = n - 1; i >= 0; i--) {
    let sum = 0; if (!segs[i].noLoad) for (const c of segs[i].kids) sum += area[c];
    area[i] = g[i] * Math.max(1, sum);
  }
  const taper0 = clean(P.taper), bTaper = P.b_taper && P.b_taper !== 'same' ? clean(P.b_taper) : null;
  for (let i = 0; i < n; i++) {
    const s = segs[i], taper = s.order > 0 && bTaper ? bTaper : taper0;
    let m = 1;
    if (s.shape) {}   // pads, globes, caudex: taper is part of their own shape gene
    else if (taper === 'thick base') m = 1 + 0.5 * (1 - s.u);
    else if (taper === 'club') m = 0.55 + 1.1 * s.u;
    else if (taper === 'swollen middle') m = 1 + 1.1 * Math.sin(Math.PI * s.u);
    else if (taper === 'segmented') m = 0.7 + 0.3 * Math.abs(Math.cos(s.u * Math.PI * 3));
    else if (taper === 'lobed') m = 1 + 0.35 * Math.sin(s.u * Math.PI * 4) ** 2;
    const kw = s.kind === 'fleshy' && !s.wFix ? 2.4 : 1;
    // Thickness comes slowly: a new piece is thin and fills out long after it has stopped stretching. Wood and fleshy stems go on till the
    // plant is grown, soft stems are done sooner. A new branch starts from nothing; a pad or globe swells from a bud.
    const [thin, till] = YOUNG[s.kind], b0 = s.birth + s.dur * 0.3, end = Math.min(0.97, till ? s.birth + s.dur * till : 0.97);
    const how = s.kind === 'fleshy' ? 'flesh' : 'wide', thinner = care && g[i] > 0 && !s.stub && !s.noLoad;
    const ramp = thinner ? (s.shape ? (s.shape === 'caudex' ? 0.3 + 0.7 * g[i] : Math.pow(g[i], 0.8)) * Care.mean(care, how, 'stem', s.birth, s.dur, t) : (thin * Care.mean(care, how, 'stem', s.birth, s.dur, t) + (1 - thin) * Care.gain(care, how, 'thick', b0, Math.max(0.02, end - b0), wide))
      * (s.wFix && (s.parent < 0 || segs[s.parent].axis !== s.axis) ? (s.goesOn ? 0.6 + 0.4 * g[i] : smooth(g[i] / 0.6)) : 1)) : s.shape ? (s.shape === 'caudex' ? 0.3 + 0.7 * g[i] : Math.pow(g[i], 0.8)) : (thin + (1 - thin) * smooth((wide - b0) / Math.max(0.02, end - b0)))
      * (s.wFix && (s.parent < 0 || segs[s.parent].axis !== s.axis) ? (s.goesOn ? 0.6 + 0.4 * g[i] : smooth(g[i] / 0.6)) : 1);
    // fleshy stems grow with their branch load more gently than woody ones (else a fleshy trunk balloons)
    const load = s.kind === 'fleshy' ? Math.pow(area[i], 0.3) : Math.sqrt(area[i]);
    w[i] = (s.wn || 1) * (s.wk || 1) * (s.wFix ? s.wFix * m * ramp : Math.min(plant.maxW, (s.wt ?? plant.wTip) * kw * load * m * ramp * (s.stub ? 0.7 : 1)));
  }
  if (breath) for (let i = 0; i < n; i++) w[i] *= 1 + (segs[i].shape ? 0.06 : 0.13) * breath;
  // a branch starts no wider than the stem it grows from, then swells to its own width
  for (let i = 0; i < n; i++) {
    const s = segs[i], p = s.parent; if (p < 0 || s.shape || segs[p].shape || segs[p].noLoad) continue;
    w[i] = Math.min(w[i], w[p] * (segs[p].axis === s.axis ? 1.6 : 0.95));
  }
  const th = physics ? plant.state.th : null, hook = t < 0.45 ? crook(plant, g, t) : null;
  for (let i = 0; i < n; i++) {
    const s = segs[i];
    const pa = s.parent < 0 ? UP : abs[s.parent];
    abs[i] = pa + s.rel + (th ? th[i] : 0) + (plant.droop ? plant.droop[i] : 0) + (hook ? hook[i] : 0);      // droop: bent by the fruit it carries (FruitMove.bend)
    if (s.parent < 0) { ax[i] = s.bx; ay[i] = s.by; }
    else if (segs[s.parent].shape === 'caudex') { const p = segs[s.parent]; if (notched(p) || p.gene && p.gene.hook) [ax[i], ay[i]] = blobSpot(p, { ax, ay, abs, g, w }, s.parent, 0.93); else { ax[i] = ex[s.parent]; ay[i] = ey[s.parent] + w[s.parent] * 0.08; } }
    else if (s.att) {   // attached on the parent's body (pads sprout from the rim), scaled with the parent's growth
      const p = segs[s.parent], pa2 = abs[s.parent], pl = p.len * g[s.parent], sg = Math.sign(s.att.f) || 1;
      const lat = (s.att.f != null ? Math.abs(s.att.f) * blobHalf(p, s.att.t, sg, w[s.parent]) * sg : s.att.lat * w[s.parent]) + blobBend(p, s.att.t, pl);
      const al = pl * (s.att.t - blobNotch(p, s.att.t, s.att.f ?? s.att.lat * 2));
      ax[i] = ax[s.parent] + Math.cos(pa2) * al - Math.sin(pa2) * lat; ay[i] = ay[s.parent] + Math.sin(pa2) * al + Math.cos(pa2) * lat;
    }
    else { const o = s.offW ? w[s.parent] * s.offW : 0; ax[i] = ex[s.parent] + Math.cos(abs[i]) * o; ay[i] = ey[s.parent] + Math.sin(abs[i]) * o; }
    const L = s.len * g[i];
    ex[i] = ax[i] + Math.cos(abs[i]) * L; ey[i] = ay[i] + Math.sin(abs[i]) * L; if (care) { const off = care.off[i] = Math.max(s.parent < 0 ? 0 : care.off[s.parent], g[i] > 0 ? Math.abs(s.len / care.len0[i] - 1) : 0); if (ey[i] > care.floor[i]) ey[i] += (care.floor[i] - ey[i]) * Math.min(1, off * 8); }      // off: how far care changed the way to here; only then can it have sunk
  }
  return { g, w, ax, ay, ex, ey, abs };
}

// ---------------------------------------------------------------------------
//  Touch physics: every segment and leaf is a damped angular spring
// ---------------------------------------------------------------------------
const mouse = { x: -99, y: -99, vx: 0, vy: 0, over: false };
// How each kind of stem moves. give: how far a push bends it; spring: how hard and fast it springs back; keep: how much swing
// is left after each 60th of a second; max: the most one segment bends; thin: the width at which a stem gives half as much.
// Wood hardly gives: thin twigs shiver and stop, a trunk stands still. Soft stems sway. Fleshy ones yield slowly and don't swing.
// FIRM: a stem that gives less than this stands quite still, because nobody would see it move (fleshy: from about 40 plant pixels wide, soft 28, wood 11). A plant of such stems is drawn much faster (PlantView)
const FIRM = 0.03;
const MOVES = {
  woody:      { give: 0.75, spring: 0.075, keep: 0.82, max: 0.05, thin: 2 },
  herbaceous: { give: 1.0, spring: 0.017, keep: 0.915, max: 0.11, thin: 5 },
  fleshy:     { give: 0.6, spring: 0.03, keep: 0.78, max: 0.05, thin: 7 },
};
// dt: the time since the last call, in 60ths of a second. Returns false once the stems are at rest.
function step(plant, ps, t, dt = 1) {
  const { segs, leaves, state } = plant, n = segs.length, loose = plant.loose ?? 1;
  const { th, om, lth, lom } = state;
  const soft = j => { const M = MOVES[segs[j].kind], q = ps.w[j] / M.thin; return loose / (1 + q * q); };      // thick stems give less
  const touchR = 3, still = j => (segs[j].pinned || segs[j].anchored) && ps.g[j] >= 1 || soft(j) < FIRM;      // pinned climbers, anchored arches and roots, and very thick stems
  if (mouse.over && (mouse.vx || mouse.vy)) {
    // the whole way the cursor went, so a fast brush misses nothing and pushes as much on a slow screen as on a fast one
    const far = Math.hypot(mouse.vx, mouse.vy), parts = Math.min(24, Math.ceil(far / 3)), slow = Math.min(1, 14 * dt / far), vx = mouse.vx / parts * slow, vy = mouse.vy / parts * slow;
    for (let z = 1; z <= parts; z++) {
      const mx = mouse.x - mouse.vx * (1 - z / parts), my = mouse.y - mouse.vy * (1 - z / parts);
      for (let i = 0; i < n; i++) {
        if (ps.g[i] <= 0) continue;
        const x0 = ps.ax[i], y0 = ps.ay[i], dx = ps.ex[i] - x0, dy = ps.ey[i] - y0, L2 = dx * dx + dy * dy;
        if (L2 < 0.01) continue;
        const q = Math.max(0, Math.min(1, ((mx - x0) * dx + (my - y0) * dy) / L2));
        if (Math.hypot(mx - x0 - dx * q, my - y0 - dy * q) > ps.w[i] / 2 + touchR) continue;
        const cr = (dx * vy - dy * vx) / Math.sqrt(L2);
        // a push bends the segments below the contact point
        let j = i, f = 0.025 / (1 + ps.w[i] * 0.4), k = 0;
        while (j >= 0 && k < 8) { if (!still(j)) om[j] += cr * f * MOVES[segs[j].kind].give * soft(j); f *= 0.6; j = segs[j].parent; k++; }
      }
    }
    if (plant.leafPos) for (let i = 0; i < leaves.length; i++) {
      const lp = plant.leafPos[i]; if (!lp) continue;
      if (Math.hypot(mouse.x - lp.cx, mouse.y - lp.cy) < lp.r + touchR) {
        const dx = Math.cos(lp.a), dy = Math.sin(lp.a);
        lom[i] += (dx * mouse.vy - dy * mouse.vx) * 0.06;
      }
    }
  }
  const m = Math.max(1, Math.ceil(dt)), h = dt / m; let moving = false;
  for (let i = 0; i < n; i++) {
    if (still(i)) { th[i] = 0; om[i] = 0; continue; }
    if (!th[i] && !om[i]) continue;
    // stiffer when thicker, but capped: above ~0.3 this explicit spring goes unstable and vibrates forever
    const M = MOVES[segs[i].kind], k = Math.min(0.3, M.spring * (1 + ps.w[i] * ps.w[i] * 0.15)), keep = Math.pow(M.keep, h), max = M.max * Math.min(1.5, soft(i));
    for (let z = 0; z < m; z++) { om[i] = (om[i] - k * th[i] * h) * keep; th[i] += om[i] * h; if (Math.abs(th[i]) > max) { th[i] = Math.sign(th[i]) * max; om[i] = 0; } }      // caps the total bend of a stem
    if (Math.abs(th[i]) < 2e-4 && Math.abs(om[i]) < 2e-5) th[i] = om[i] = 0; else moving = true;
  }
  // leaves lag behind their stem's rotation, then spring back
  if (state.prevAbs) for (let i = 0; i < leaves.length; i++) {
    const sI = leaves[i].seg, d = ps.abs[sI] - state.prevAbs[sI];
    lth[i] -= d * 0.75;
  }
  for (let i = 0; i < leaves.length; i++) {
    lom[i] += -0.03 * lth[i]; lom[i] *= 0.9; lth[i] += lom[i];
    lth[i] = Math.max(-0.8, Math.min(0.8, lth[i]));
  }
  state.prevAbs = Float32Array.from(ps.abs);
  return moving;
}

// ---------------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------------
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixWhite = (c, f) => c.map(v => Math.round(v + (255 - v) * f));
const rgbStr = c => `rgb(${c[0]},${c[1]},${c[2]})`;

const LEAF_SHAPES = {   // half-width along the blade, t 0 base → 1 tip (unit length)
  needle: t => 0.05 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.4),
  strap:  t => 0.09 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.3),
  lance:  t => 0.17 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.68)), 0.8),
  oval:   t => 0.3 * Math.pow(Math.sin(Math.PI * t), 0.75),
  round:  t => 0.46 * Math.pow(Math.sin(Math.PI * t), 0.6),
  heart:  t => 0.42 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.55)), 0.6) + (t < 0.18 ? 0.12 * (1 - t / 0.18) : 0),
};
const leafPathCache = {};
function leafPath(shape) {
  if (leafPathCache[shape]) return leafPathCache[shape];
  const f = LEAF_SHAPES[shape], p = new Path2D(), N = 24;
  p.moveTo(0, 0);
  for (let i = 1; i <= N; i++) { const t = i / N; p.lineTo(t, -f(t)); }
  for (let i = N - 1; i >= 0; i--) { const t = i / N; p.lineTo(t, f(t)); }
  p.closePath();
  return (leafPathCache[shape] = p);
}

// ---- fleshy bodies --------------------------------------------------------
// Half-width of a pad or caudex at t (0 base → 1 tip) on one side: a lumpy, slightly lopsided blob.
// Shape genes. Each fleshy plant rolls one body gene; every pad, globe or stem gets its own jittered
// copy, so a plant's parts look related but are never the same shape. Taper, stoutness and curve
// steer the gene; the alien tapers (segmented, lobed, beaded, club, swollen middle) push it far.
function rollGene(R, key, P, fam) {
  const taper = clean(P.taper), stout = P.stout, curve = clean(P.curve);
  const r = k => R(key + ':' + k), rng = (k, a, b) => a + (b - a) * r(k);
  const g = { fam };
  // where it is widest: low for thick base, high for club
  g.pk = taper === 'thick base' ? rng('pk', 0.5, 0.8) : taper === 'club' ? rng('pk', 1.7, 2.6) : rng('pk', 0.75, 1.5);
  // fullness: a low exponent is full and boxy, a high one makes pointed ends
  g.ex = taper === 'swollen middle' || taper === 'beaded' ? rng('ex', 0.22, 0.4) : rng('ex', 0.3, 1.15);
  // width / length (for globes: width / height)
  g.ratio = fam === 'globe' ? { slender: rng('ra', 0.7, 1.0), medium: rng('ra', 0.95, 1.35), stout: rng('ra', 1.3, 1.8) }[stout]
                            : { slender: rng('ra', 0.3, 0.46), medium: rng('ra', 0.45, 0.7), stout: rng('ra', 0.7, 1.05) }[stout];
  if (taper === 'beaded' && fam === 'pad') g.ratio = rng('rb', 0.8, 1.05);
  g.lobeN = 1 + Math.floor(r('ln') * 2); g.lobeA = rng('la', 0, 0.06);
  g.waist = 0; g.wpos = rng('wp', 0.35, 0.65);
  if (taper === 'segmented') g.waist = rng('w', 0.35, 0.6);
  if (taper === 'lobed') { g.lobeN = 4 + Math.floor(r('ln2') * 4); g.lobeA = rng('la2', 0.16, 0.3); }
  g.asym = rng('as', -0.14, 0.14);
  // centreline bend
  const bs = r('bs') < 0.5 ? -1 : 1;
  g.bend = bs * ({ straight: 0, lean: 0.08, arching: 0.2, 'zig-zag': 0.14, spiral: 0.35, coil: 0.42, kinked: 0.22 }[curve] || 0);
  g.sw = curve === 'S-wave' ? bs * 0.16 : 0;
  g.hook = curve === 'hooked tip' ? bs * 0.5 : 0;
  g.tip = pickW({ round: 4, point: 1, flat: 1, notch: taper === 'lobed' ? 1.5 : 0.35 }, r('tip'));
  g.ph = [r('p1') * 6.28, r('p2') * 6.28, r('p3') * 6.28];
  g.gs = taper === 'even' ? rng('gs', 0, 0.75) : rng('gs', 0.5, 1);   // how strongly a stem follows its width profile
  return g;
}
function jitterGene(g, R, key) {
  const r = k => (R(key + ':j' + k) - 0.5) * 2;
  return { ...g, pk: Math.max(0.45, g.pk * (1 + 0.28 * r('pk'))), ex: Math.max(0.2, g.ex * (1 + 0.35 * r('ex'))), ratio: g.ratio * (1 + 0.22 * r('ra')), gs: Math.max(0, Math.min(1, (g.gs || 0) + 0.2 * r('gs'))),
           lobeA: Math.max(0, g.lobeA + 0.04 * r('la')), wpos: g.wpos + 0.12 * r('wp'), waist: g.waist ? Math.max(0.15, g.waist + 0.12 * r('w')) : 0,
           asym: g.asym + 0.1 * r('as'), bend: g.bend * (1 + 0.5 * r('b')) + 0.05 * r('b2'), sw: g.sw * (1 + 0.4 * r('sw')), hook: g.hook * (1 + 0.4 * r('hk')),
           tip: g.tip,   // the tip shape is a plant-wide trait: every pad, globe and stem of a plant (and its siblings) shares it
           ph: [R(key + ':p1') * 6.28, R(key + ':p2') * 6.28, R(key + ':p3') * 6.28] };
}
// Half-width of a pad, globe or caudex at t (0 base → 1 tip) on one side.
function blobHalf(s, t, side, W) {
  t = Math.min(1, Math.max(0, t));
  const g = s.gene;
  if (!g) {   // no gene: the old fixed blob
    const pad = s.shape === 'pad', p = pad ? 1.3 : 0.9;
    const body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, p))), pad ? 0.7 : 0.6);
    return W / 2 * body;
  }
  const tt = g.tip === 'flat' ? t * 0.88 : t;    // a flat tip: the outline is cut off before it closes
  let body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(tt, g.pk))), g.ex);
  if (g.waist) body *= 1 - g.waist * Math.exp(-(((t - g.wpos) / 0.11) ** 2));
  const noise = 1 + g.lobeA * Math.sin(2 * Math.PI * g.lobeN * t + g.ph[0] + side * g.ph[1]) + 0.018 * Math.sin(2 * Math.PI * 5 * t + g.ph[2] * side) + g.asym * side;
  return W / 2 * body * Math.max(0.15, noise);
}
// Sideways offset of a blob's centreline at t (arching, S-wave, hooked tip).
function blobBend(s, t, L) {
  const g = s.gene; if (!g) return 0;
  return L * (g.bend * 4 * t * (1 - t) + g.sw * Math.sin(2 * Math.PI * t) + g.hook * Math.max(0, t - 0.6) ** 2 * 6);
}
// Distance along the blob at t: a notched tip pulls the middle of the tip back (heart shape).
function blobAlong(s, t, L) {
  const g = s.gene;
  return L * t - (g && g.tip === 'notch' ? 0.16 * L * Math.max(0, (t - 0.8) / 0.2) ** 2 : 0);
}
// How far a notched tip is drawn back at t, as a share of the length: most in the middle (f 0), nothing at the edges (f -1 and 1).
// A notched body is drawn only up to NOTCH_END. StemRender draws with this, and everything that sits on the body is placed with it.
const NOTCH_END = 0.95, notched = s => !!s.gene && s.gene.tip === 'notch';
function blobNotch(s, t, f = 0) {
  return notched(s) ? 0.17 * Math.max(0, (Math.min(t, NOTCH_END) - 0.7) / 0.25) ** 2 * (1 - Math.min(1, Math.abs(f))) : 0;
}
// A place on the body of segment i as it is drawn: t along it (0 base, 1 the very tip), f across it (-1 one edge, 0 middle, 1 the other)
function blobSpot(s, ps, i, t, f = 0) {
  if (notched(s)) t = Math.min(t, NOTCH_END);
  const a = ps.abs[i], ca = Math.cos(a), sa = Math.sin(a), L = s.len * ps.g[i], W = s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i];
  const off = blobBend(s, t, L) + f * blobHalf(s, t, f >= 0 ? 1 : -1, W), al = L * (t - blobNotch(s, t, f));
  return [ps.ax[i] + ca * al - sa * off, ps.ay[i] + sa * al + ca * off];
}
function blobPath(s, ps, i) {
  const x0 = ps.ax[i], y0 = ps.ay[i], a = ps.abs[i], L = s.len * ps.g[i];
  const W = s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i];
  if (L < 0.3) return null;
  const ca = Math.cos(a), sa = Math.sin(a), N = 40, p = new Path2D();
  const pt = (t, side) => { const h = blobHalf(s, t, side, W) * side + blobBend(s, t, L), al = blobAlong(s, t, L); return [x0 + ca * al - sa * h, y0 + sa * al + ca * h]; };
  for (let k = 0; k <= N; k++) { const [x, y] = pt(k / N, 1); k ? p.lineTo(x, y) : p.moveTo(x, y); }
  for (let k = N; k >= 0; k--) { const [x, y] = pt(k / N, -1); p.lineTo(x, y); }
  p.closePath();
  return p;
}
// One smooth body for a whole fleshy axis: its centreline through the nodes (Catmull-Rom), its
// width at each node, a rounded tip. Replaces per-internode quads, which look mechanical.
function axisBody(ids, ps, plant, minW0) {
  const minW = minW0 ?? (plant.segs[ids[0]].kind === 'woody' ? 1 : 0);   // woody twigs never thinner than one pixel
  const pts = [], ws = []; let tipW = 0;
  for (let k = 0; k < ids.length; k++) {
    const i = ids[k]; if (ps.g[i] <= 0) break;
    if (!k) { pts.push([ps.ax[i], ps.ay[i]]); ws.push(Math.max(minW, ps.w[i])); }
    const nx = ids[k + 1], grown = nx != null && ps.g[nx] > 0;
    pts.push([ps.ex[i], ps.ey[i]]);
    const own = ps.w[i] * (plant.segs[i].wFix ? 0.92 : 0.6); tipW = tipW + (own - tipW) * ps.g[i];      // the width of the tip passes smoothly to the next piece
    ws.push(Math.max(minW, grown ? tipW + ((ps.w[i] + ps.w[nx]) / 2 - tipW) * ps.g[nx] : tipW));
  }
  if (pts.length < 2) return null;
  // drop near-duplicate points (squashed internodes)
  const P = [pts[0]], Wd = [ws[0]];
  for (let k = 1; k < pts.length; k++) {
    const q = P[P.length - 1];
    if (Math.hypot(pts[k][0] - q[0], pts[k][1] - q[1]) < 0.4 && k < pts.length - 1) { Wd[Wd.length - 1] = Math.max(Wd[Wd.length - 1], ws[k]); continue; }
    P.push(pts[k]); Wd.push(ws[k]);
  }
  if (P.length < 2) return null;
  // Catmull-Rom subdivision
  const S = [], SW = [], sub = 4;
  for (let k = 0; k < P.length - 1; k++) {
    const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
    for (let j = 0; j < sub; j++) {
      const t = j / sub, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      S.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      SW.push(Wd[k] + (Wd[k + 1] - Wd[k]) * t);
    }
  }
  S.push(P[P.length - 1]); SW.push(Wd[Wd.length - 1]);
  const n = S.length, L = [], Rr = [], ang = [];
  for (let k = 0; k < n; k++) {
    const a = S[Math.max(0, k - 1)], b = S[Math.min(n - 1, k + 1)];
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]); ang.push(t);
    const nx = -Math.sin(t), ny = Math.cos(t), h = SW[k] / 2;
    L.push([S[k][0] + nx * h, S[k][1] + ny * h]); Rr.push([S[k][0] - nx * h, S[k][1] - ny * h]);
  }
  const p = new Path2D();
  p.moveTo(L[0][0], L[0][1]);
  for (let k = 1; k < n; k++) p.lineTo(L[k][0], L[k][1]);
  // tip: rounded, or from the stem's gene pointed, flat or notched
  const e = S[n - 1], aT = ang[n - 1], hT = SW[n - 1] / 2, tip = (plant.segs[ids[0]].gene || {}).tip || 'round';
  if (tip === 'point') p.lineTo(e[0] + Math.cos(aT) * hT * 1.4, e[1] + Math.sin(aT) * hT * 1.4);
  else if (tip === 'notch') { p.lineTo(e[0] + Math.cos(aT) * hT * 0.4 + Math.cos(aT + Math.PI / 2) * hT * 0.5, e[1] + Math.sin(aT) * hT * 0.4 + Math.sin(aT + Math.PI / 2) * hT * 0.5);
                              p.lineTo(e[0] - Math.cos(aT) * hT * 0.25, e[1] - Math.sin(aT) * hT * 0.25);
                              p.lineTo(e[0] + Math.cos(aT) * hT * 0.4 - Math.cos(aT + Math.PI / 2) * hT * 0.5, e[1] + Math.sin(aT) * hT * 0.4 - Math.sin(aT + Math.PI / 2) * hT * 0.5); }
  else if (tip !== 'flat') p.arc(e[0], e[1], hT, aT + Math.PI / 2, aT - Math.PI / 2, true);   // rounded tip
  for (let k = n - 1; k >= 0; k--) p.lineTo(Rr[k][0], Rr[k][1]);
  p.arc(S[0][0], S[0][1], SW[0] / 2, ang[0] - Math.PI / 2, ang[0] + Math.PI / 2, true);                     // rounded base
  p.closePath();
  return p;
}
// Every fleshy axis is its own outlined shape, drawn parent first so branches sit in front.
// At a branch's base the parent's fill is repainted in a small disc: the branch's outline
// vanishes there, so it grows out of the parent fused, while it keeps its outline everywhere
// else (also where it crosses in front of the parent further out). Main stems fuse the same
// way with the main stems drawn before them.
// Outlined stems, fleshy and woody, painted per branch into a pixel label grid:
//   fleshy: white fill, black ring;  woody: black fill, white ring.
function drawOutlined(lx, plant, ps, armGeom, olPx) {
  const { segs, P } = plant, groups = new Map(), stubs = new Map();
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]; if (s.kind === 'herbaceous') continue;
    const m = s.stub ? stubs : groups;
    if (!m.has(s.axis)) m.set(s.axis, []);
    m.get(s.axis).push(i);
  }
  const cache = new Map();
  const pieces = ax => {
    if (cache.has(ax)) return cache.get(ax);
    const ids = groups.get(ax) || [], out = [];
    if (ids.length && (segs[ids[0]].shape === 'pad' || segs[ids[0]].shape === 'caudex')) { const p = blobPath(segs[ids[0]], ps, ids[0]); if (p) out.push(p); }
    else if (ids.length) {
      const body = axisBody(ids, ps, plant); if (body) out.push(body);
      if (clean(P.taper) === 'beaded') for (const i of ids) if (ps.g[i] >= 1) { const p = new Path2D(); p.arc(ps.ex[i], ps.ey[i], Math.max(1.2, ps.w[i] * 0.62), 0, Math.PI * 2); out.push(p); }
    }
    for (const i of stubs.get(ax) || []) if (ps.g[i] > 0) { const p = new Path2D(); p.arc(ps.ex[i], ps.ey[i], Math.max(1, ps.w[i] / 2), 0, Math.PI * 2); out.push(p); }
    // prickles, thorns and hooks are outgrowths of the stem: part of its body, so the outline goes round them
    if (ids.length) for (const ar of plant.arms) if (segs[ar.seg].axis === ax && !segs[ar.seg].stub) { const g = armGeom(ar); if (g && g.body) out.push(g.body); }
    cache.set(ax, out);
    return out;
  };
  // Draw order: parents first (a branch fuses into what's under it), but branches that leave the same
  // point (one node, the caudex top, the shared base of a clump) are shuffled, per plant, so the left one
  // isn't always the one at the back.
  const byFirst = [...groups.keys()].sort((a, b) => groups.get(a)[0] - groups.get(b)[0]);
  const sibs = new Map(), key = new Map(), Rz = rndOf(plant.seed + ':z');
  for (const ax of byFirst) { const p = segs[groups.get(ax)[0]].parent; if (!sibs.has(p)) sibs.set(p, []); sibs.get(p).push(ax); }
  for (const [p, list] of sibs) {
    const ks = list.map(ax => groups.get(ax)[0]);
    for (let k = ks.length - 1; k > 0; k--) { const j = Math.floor(Rz(p + ':' + k) * (k + 1)); [ks[k], ks[j]] = [ks[j], ks[k]]; }
    list.forEach((ax, k) => key.set(ax, ks[k]));
  }
  // a branch never goes before the axis it grows from
  for (const ax of byFirst) {
    const p = segs[groups.get(ax)[0]].parent, pa = p >= 0 && groups.has(segs[p].axis) ? segs[p].axis : null;
    if (pa != null && pa !== ax) key.set(ax, Math.max(key.get(ax), key.get(pa) + 1e-3 * (1 + groups.get(ax)[0] / 1e4)));
  }
  const order = byFirst.sort((a, b) => key.get(a) - key.get(b));
  if (!order.length) return;
  // Painted in the pixel grid, not as a vector stroke: an anti-aliased 1 px stroke snaps to 1 or 2 px,
  // dark or light, depending on where the edge falls, so the outline looked thicker on some branches.
  // Here every shape is a hard mask and its outline is exactly the ring of pixels around it.
  const rs = lx.getTransform().a, W = lx.canvas.width, H = lx.canvas.height;
  if (!fleshyScratch || fleshyScratch.width !== W || fleshyScratch.height !== H) {
    fleshyScratch = document.createElement('canvas'); fleshyScratch.width = W; fleshyScratch.height = H;
    fleshyOut = document.createElement('canvas'); fleshyOut.width = W; fleshyOut.height = H;
  }
  const sx = fleshyScratch.getContext('2d', { willReadFrequently: true });
  const label = new Uint8Array(W * H);                    // 0 nothing, 1 outline colour, 2 white
  const r = Math.max(1, Math.round(olPx)), kern = [];   // outline width in screen pixels
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx || dy) && dx * dx + dy * dy <= r * r) kern.push([dx, dy]);
  const boxOf = (x0, y0, x1, y1, m) => {
    const bx0 = Math.max(0, Math.floor((x0 - m) * rs)), by0 = Math.max(0, Math.floor((y0 - m) * rs));
    const bx1 = Math.min(W, Math.ceil((x1 + m) * rs)), by1 = Math.min(H, Math.ceil((y1 + m) * rs));
    return bx1 > bx0 && by1 > by0 ? { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } : null;
  };
  // rasterize draw(c) inside box b and return a hard mask (alpha above thr)
  const raster = (draw, b, thr) => {
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(b.x, b.y, b.w, b.h);
    sx.save(); sx.beginPath(); sx.rect(b.x, b.y, b.w, b.h); sx.clip(); sx.setTransform(rs, 0, 0, rs, 0, 0);
    sx.fillStyle = sx.strokeStyle = '#000'; sx.lineCap = sx.lineJoin = 'round';
    draw(sx); sx.restore();
    const d = sx.getImageData(b.x, b.y, b.w, b.h).data, m = new Uint8Array(b.w * b.h);
    for (let k = 0; k < m.length; k++) m[k] = d[k * 4 + 3] > thr ? 1 : 0;
    return m;
  };
  const put = (m, b, v) => { for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (m[y * b.w + x]) label[(b.y + y) * W + b.x + x] = v; };
  // A main stem that rises from the soil is cut at the ground line: its base (a globe's bottom, a column's
  // rounded foot) sinks into the soil. Everything else, branches hanging below the soil line included,
  // is drawn over the soil.
  const gRow = Math.round(GROUND * rs);
  const cutSoil = (m, b) => { for (let y = Math.max(0, gRow - b.y); y < b.h; y++) m.fill(0, y * b.w, (y + 1) * b.w); return m; };
  const roots = [];
  for (const ax of order) {
    const pcs = pieces(ax); if (!pcs.length) continue;
    const ids = groups.get(ax), first = ids[0], s0 = segs[first];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of [...ids, ...(stubs.get(ax) || [])]) {
      const e = segs[i].shape ? Math.max(segs[i].len, ps.w[i]) : ps.w[i];
      x0 = Math.min(x0, ps.ax[i] - e, ps.ex[i] - e); x1 = Math.max(x1, ps.ax[i] + e, ps.ex[i] + e);
      y0 = Math.min(y0, ps.ay[i] - e, ps.ey[i] - e); y1 = Math.max(y1, ps.ay[i] + e, ps.ey[i] + e);
    }
    const b = boxOf(x0, y0, x1, y1, 9); if (!b) continue;
    // 1. outline: the ring of pixels just outside the shape
    const woody = s0.kind === 'woody', RING = woody ? 2 : 1, FILL = woody ? 1 : 2;
    // woody twigs can be 1 px wide: a lower threshold keeps thin diagonals unbroken
    const rooted = s0.parent < 0;
    const m = raster(c => { for (const p of pcs) c.fill(p); }, b, woody ? 90 : 127);
    if (rooted) cutSoil(m, b);
    const ring = new Uint8Array(m.length);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (m[y * b.w + x])
      for (const [dx, dy] of kern) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < b.w && Y < b.h && !m[Y * b.w + X]) ring[Y * b.w + X] = 1; }
    if (rooted) cutSoil(ring, b);   // no outline along the cut
    put(ring, b, RING);
    // spines go between outline and fill: they leave from the edge, and the branches in front cover them.
    // They are filled needles, never wider than the outline, cut out with the same hard threshold as the stems.
    const needles = plant.arms.filter(ar => ids.includes(ar.seg)).map(armGeom).filter(g => g && g.needle);
    if (needles.length) { const nm = raster(c => { for (const g of needles) c.fill(g.needle); }, b, 127); put(rooted ? cutSoil(nm, b) : nm, b, 1); }
    // 2. fuse the base: repaint what it grows out of, inside a small disc
    const par = s0.parent >= 0 && segs[s0.parent].kind !== 'herbaceous' && groups.has(segs[s0.parent].axis) ? segs[s0.parent].axis : null;
    const UFILL = par != null && segs[s0.parent].kind === 'woody' ? 1 : par != null ? 2 : FILL;   // repaint with the parent's own fill
    const under = par != null ? [par] : s0.parent < 0 ? roots.filter(r => segs[groups.get(r)[0]].kind === s0.kind) : [];
    if (under.length) {
      const cw = ps.w[first], pw = s0.parent >= 0 ? ps.w[s0.parent] : cw;
      const D = Math.min(pw * 0.5, cw * 0.6) + cw * 0.55 + (olPx / rs) * 1.5, cx = ps.ax[first], cy = ps.ay[first];
      const bd = boxOf(cx - D, cy - D, cx + D, cy + D, 1);
      if (bd) { const um = raster(c => { c.beginPath(); c.arc(cx, cy, D, 0, Math.PI * 2); c.clip(); for (const u of under) for (const p of pieces(u)) c.fill(p); }, bd, woody ? 90 : 127);
                put(rooted || (par != null && segs[groups.get(par)[0]].parent < 0) ? cutSoil(um, bd) : um, bd, UFILL); }
    }
    // 3. fill
    put(m, b, FILL);
    if (s0.parent < 0) roots.push(ax);
  }
  // compose
  const col = [0, 0, 0],   // label 1 = black, 2 = white
        ox = fleshyOut.getContext('2d'), img = ox.createImageData(W, H), d = img.data;
  for (let k = 0; k < label.length; k++) {
    const v = label[k]; if (!v) continue;
    const c = v === 1 ? col : [255, 255, 255];
    d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2]; d[k * 4 + 3] = 255;
  }
  ox.putImageData(img, 0, 0);
  lx.save(); lx.setTransform(1, 0, 0, 1, 0, 0); lx.drawImage(fleshyOut, 0, 0); lx.restore();
}
let fleshyScratch = null, fleshyOut = null;

let layerC = null;
function render(plant, t, ctx, rs, o, physics) {
  const ps = pose(plant, t, physics);
  const { segs, leaves, arms, buds, P } = plant;
  const leafRgb = hexRgb(o.leafCol), shades = [0, 0.08, 0.16].map(f => mixWhite(leafRgb, f));
  const leafCol = rgbStr(leafRgb), W = CW * rs, Hh = CH * rs, olPx = o.outline ?? 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hh);
  ctx.setTransform(rs, 0, 0, rs, 0, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  // soil
  ctx.fillStyle = '#000'; ctx.fillRect(0, GROUND, CW, CH - GROUND);
  // seed and first root (roots come first)
  const sx = (plant.rootsAt && plant.rootsAt[0] ? plant.rootsAt[0].x : plant.cx);
  const rootL = smooth(t / 0.12) * 14 + smooth((t - 0.1) / 0.8) * 16;
  if (rootL > 0.3) { ctx.strokeStyle = '#fff'; ctx.lineWidth = LW; ctx.beginPath(); ctx.moveTo(sx, GROUND + 1); ctx.lineTo(sx + 1, GROUND + 1 + rootL); ctx.stroke(); }
  // more contact points (an arch touching down, prop roots, a lying coil): a small fan of white rootlets at each
  (plant.rootsAt || []).slice(1).forEach((r, q) => {
    const g = smooth((t - r.birth) / 0.12); if (g <= 0) return;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = LW; ctx.beginPath();
    for (const a of [-0.5, 0.05, 0.55]) { const L = (6 + 5 * Math.abs(Math.sin(q * 3.7 + a * 5))) * g; ctx.moveTo(r.x, GROUND + 1); ctx.lineTo(r.x + Math.sin(a) * L, GROUND + 1 + Math.cos(a) * L); }
    ctx.stroke();
  });
  if (t < 0.2) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = LW; ctx.beginPath(); ctx.ellipse(sx, GROUND, 2.6, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }

  // leaves: positions (also used for touch)
  const leafPos = [];
  // a point on a fat body: t along the segment, f across it (-1..1 of the half-width)
  const surfPt = (i, t, f) => {
    const s = segs[i], a = ps.abs[i], ca = Math.cos(a), sa = Math.sin(a), sd = f >= 0 ? 1 : -1;
    if (s.shape) {
      const Lb = s.len * ps.g[i], W = s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i];
      const off = blobBend(s, t, Lb) + sd * blobHalf(s, t, sd, W) * Math.abs(f), al = blobAlong(s, t, Lb);
      return [ps.ax[i] + ca * al - sa * off, ps.ay[i] + sa * al + ca * off];
    }
    const off = f * ps.w[i] / 2 * 0.92;
    return [ps.ax[i] + (ps.ex[i] - ps.ax[i]) * t - sa * off, ps.ay[i] + (ps.ey[i] - ps.ay[i]) * t + ca * off];
  };
  const drawLeaf = (i, front) => {
    const l = leaves[i]; if (l.front !== front) return;
    const gl = smooth((t - l.birth) / l.dur); if (gl <= 0 || ps.g[l.seg] <= 0) return;
    const a = ps.abs[l.seg] + l.rel + (physics ? plant.state.lth[i] : 0);
    let x = ps.ex[l.seg], y = ps.ey[l.seg];
    if (l.t !== undefined) [x, y] = surfPt(l.seg, l.t, l.f);
    const st = l.stalk * gl;
    const bx = x + Math.cos(a) * st, by = y + Math.sin(a) * st;
    const len = l.len * gl, wid = l.wid * gl;
    leafPos[i] = { cx: bx + Math.cos(a) * len / 2, cy: by + Math.sin(a) * len / 2, r: Math.max(2, len / 2), a };
    if (!o.showLeaves) return;
    const fleshyL = P.lflesh === 'fleshy', col = rgbStr(shades[l.shade]);
    if (st > 0.3) { ctx.strokeStyle = fleshyL ? leafCol : col; ctx.lineWidth = LW; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke(); }
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a); ctx.scale(Math.max(len, 0.5), Math.max(wid, 0.5));
    const p = leafPath(P.lshape);
    if (fleshyL) {
      ctx.restore(); ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
      const m = new DOMMatrix().scale(Math.max(len, 0.5), Math.max(wid * 1.25, 0.5)); const pp = new Path2D(); pp.addPath(p, m);
      ctx.strokeStyle = leafCol; ctx.lineWidth = LW * 2; ctx.stroke(pp); ctx.fillStyle = '#fff'; ctx.fill(pp);
    } else { ctx.fillStyle = col; ctx.fill(p); }
    ctx.restore();
  };
  for (let i = 0; i < leaves.length; i++) drawLeaf(i, false);

  // stems are drawn over the soil; only the base of a main stem rising from the soil is cut at the ground line
  // stems: woody black, herbaceous leaf colour, fleshy white with an outline outside the shape
  // herbaceous: one smooth body per axis, a spline through its nodes (no corners at the nodes),
  // never thinner than the line width; fleshy and woody are drawn per axis by drawOutlined
  const herbAx = new Map(), herbParts = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]; if (s.kind !== 'herbaceous' || ps.g[i] <= 0) continue;
    if (s.stub) { const p = new Path2D(); p.arc(ps.ex[i], ps.ey[i], Math.max(0.7, ps.w[i] / 2), 0, Math.PI * 2); herbParts.push(p); continue; }
    if (!herbAx.has(s.axis)) herbAx.set(s.axis, []);
    herbAx.get(s.axis).push(i);
  }
  const beaded = clean(P.taper) === 'beaded';
  const herbRooted = [];
  for (const ids of herbAx.values()) {
    const body = axisBody(ids, ps, plant, LW); if (body) (segs[ids[0]].parent < 0 ? herbRooted : herbParts).push(body);
    if (beaded) for (const i of ids) if (ps.g[i] >= 1) { const p = new Path2D(); p.arc(ps.ex[i], ps.ey[i], Math.max(1.2, ps.w[i] * 0.62), 0, Math.PI * 2); herbParts.push(p); }
  }
  const stemCol = { woody: '#000', herbaceous: leafCol, fleshy: '#000' };
  ctx.fillStyle = leafCol; for (const p of herbParts) ctx.fill(p);
  ctx.save(); ctx.beginPath(); ctx.rect(-50, -50, CW + 100, GROUND + 50); ctx.clip(); for (const p of herbRooted) ctx.fill(p); ctx.restore();
  // armature, as filled shapes in plant units (sharp points, no round caps):
  //   prickle (rose): broad base on the stem, short, its point hooked back down toward the soil
  //   thorn (hawthorn): a modified twig at the node, long, tapering, pointing out and up
  //   hook (alien): a claw that curls right back
  //   spine (cactus): thin needles, 1–3 per areole, never wider than the outline
  // Prickles, thorns and hooks become part of the stem body; spines are separate needles.
  const olw = olPx / rs, fr = x => x - Math.floor(x), geoCache = new Map();
  const armGeom = ar => {
    if (geoCache.has(ar)) return geoCache.get(ar);
    const i = ar.seg, s = segs[i]; let g = null;
    if (t >= ar.birth && ps.g[i] > 0) {
      const a = ps.abs[i]; let x = ps.ax[i] + (ps.ex[i] - ps.ax[i]) * ar.t, y = ps.ay[i] + (ps.ey[i] - ps.ay[i]) * ar.t;
      let hw = ps.w[i] / 2;
      if (s.shape) { const Lb = s.len * ps.g[i], b = blobBend(s, ar.t, Lb), al = blobAlong(s, ar.t, Lb), W = s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i];
                     hw = blobHalf(s, ar.t, ar.side, W); x = ps.ax[i] + Math.cos(a) * al - Math.sin(a) * b; y = ps.ay[i] + Math.sin(a) * al + Math.cos(a) * b; }
      const nrm = a + ar.side * Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a), nx = Math.cos(nrm), ny = Math.sin(nrm);
      const v = ar.v ?? fr(ar.t * 97.13 + i * 0.618), sz = 0.85 + 0.3 * v;
      // rooted this deep inside the body: the drawn edge has swell and noise, so it can sit inside hw
      const dIn = Math.max(0.4, hw * 0.55);
      // a point in the arm's frame: along the stem (toward the tip) and out from the edge
      const P = (along, out, e = hw) => [x + ux * along + nx * (e + out), y + uy * along + ny * (e + out)];
      const shape = pts => { const p = new Path2D(); p.moveTo(...pts[0]); for (let k = 1; k < pts.length; k += 2) p.quadraticCurveTo(...pts[k], ...pts[k + 1]); p.closePath(); return p; };
      if (ar.type === 'prickle') {
        const bw = Math.min(4.2, Math.max(2.6, ps.w[i] * 0.9)) * sz, h = bw * 0.85;
        // a wide base flowing out of the stem, the upper edge a long convex sweep, the lower edge hollowed
        // out, the point hooked back down toward the soil: the classic rose prickle
        g = { body: shape([P(bw * 0.6, -dIn), P(bw * 0.25, h * 0.75), P(-bw * 0.45, h), P(-bw * 0.3, h * 0.2), P(-bw * 0.6, -dIn)]) };
      } else if (ar.type === 'thorn') {
        const bw = Math.min(3.4, Math.max(2.2, ps.w[i] * 0.7)) * sz, L = (4.6 + 1.8 * v);
        // both edges a little concave, tip leaning toward the stem tip
        g = { body: shape([P(bw * 0.5, -dIn), P(bw * 0.25 + L * 0.2, L * 0.4), P(L * 0.35, L), P(-bw * 0.1 + L * 0.12, L * 0.45), P(-bw * 0.5, -dIn)]) };
      } else if (ar.type === 'hook') {
        const bw = Math.min(3.2, Math.max(2.2, ps.w[i] * 0.6)) * sz, h = 3 * sz;
        // outer edge sweeps out and round, inner edge cuts back in: a crescent claw
        g = { body: shape([P(bw * 0.5, -dIn), P(bw * 0.6, h * 1.25), P(-h * 0.9, h * 0.75), P(-bw * 0.1, h * 0.6), P(-bw * 0.5, -dIn)]) };
      } else if (ar.type === 'spine') {
        // each areole its own: 1–3 needles, uneven lengths and angles, leaning a little toward the tip.
        // A needle starts inside the body (the fill covers that part), is olw wide just past the edge,
        // then tapers to a point.
        const cnt = 1 + Math.floor(v * 3), p = new Path2D();
        for (let q = 0; q < cnt; q++) {
          const d = nrm - ar.side * 0.25 + (q - (cnt - 1) / 2) * 0.5 + (fr(v * 7.3 + q * 0.37) - 0.5) * 0.4;
          const len = 4.2 * (0.6 + 0.8 * fr(v * 13.7 + q * 3.1)), dx = Math.cos(d), dy = Math.sin(d), w2 = olw / 2;
          // each needle leaves from its own spot, a little apart, so they don't merge into a wedge at the base
          const off = -ar.side * (q - (cnt - 1) / 2) * (olw * 1.6 + 0.5);   // same order as their angles: they fan out, never cross
          const ex = x + ux * off + nx * hw, ey = y + uy * off + ny * hw;   // where it leaves the edge
          const bx = ex - dx * dIn, by = ey - dy * dIn, sh = dIn + len * 0.35, L = dIn + len;
          p.moveTo(bx - dy * w2, by + dx * w2);
          p.lineTo(bx - dy * w2 + dx * sh, by + dx * w2 + dy * sh);
          p.lineTo(bx + dx * L, by + dy * L);
          p.lineTo(bx + dy * w2 + dx * sh, by - dx * w2 + dy * sh);
          p.lineTo(bx + dy * w2, by - dx * w2);
          p.closePath();
        }
        g = { needle: p };
      }
    }
    geoCache.set(ar, g);
    return g;
  };
  // fleshy: white, a 1 px black outline outside the shape, per branch, fused at the base
  drawOutlined(ctx, plant, ps, armGeom, olPx);
  ctx.fillStyle = leafCol;
  for (const ar of arms) if (segs[ar.seg].kind === 'herbaceous') { const g = armGeom(ar); if (g) ctx.fill(g.body || g.needle); }
  // fused crossings (net) and rungs (ladder): a short stem between two grown nodes, with a knot at each end
  for (const lk of plant.links || []) {
    if (ps.g[lk.a] < 1 || ps.g[lk.b] < 1) continue;
    const k = segs[lk.a].kind, c = k === 'herbaceous' ? leafCol : '#000', lw = Math.max(LW, Math.min(ps.w[lk.a], ps.w[lk.b]) * 0.8 * (lk.wk || 1));
    const x1 = ps.ex[lk.a], y1 = ps.ey[lk.a], x2 = ps.ex[lk.b], y2 = ps.ey[lk.b], sg = (lk.sag || 0) * Math.hypot(x2 - x1, y2 - y1);
    ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 - (y2 - y1) * 0 + 0, (y1 + y2) / 2 + sg, x2, y2); ctx.stroke();
    for (const i of [lk.a, lk.b]) { ctx.beginPath(); ctx.arc(ps.ex[i], ps.ey[i], Math.max(0.8, ps.w[i] * 0.75), 0, Math.PI * 2); ctx.fill(); }
  }
  // climber attachment: short rootlets at the pinned nodes
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]; if (!s.pinned || s.runner || ps.g[i] < 1 || i % 2) continue;
    ctx.strokeStyle = stemCol[s.kind]; ctx.lineWidth = LW; ctx.beginPath();
    for (const sd of [-1, 1]) { const a = ps.abs[i] + sd * 2.2; ctx.moveTo(ps.ex[i], ps.ey[i]); ctx.lineTo(ps.ex[i] + Math.cos(a) * 2.5, ps.ey[i] + Math.sin(a) * 2.5); }
    ctx.stroke();
  }
  for (let i = 0; i < leaves.length; i++) drawLeaf(i, true);
  // buds: the end of a flower stalk (grey = a spent tip on relay stems)
  for (const b of buds) {
    const gb = smooth((t - b.birth) / 0.05); if (gb <= 0) continue;
    const i = b.seg, r = (b.grey ? 0.9 : 2) * gb;
    ctx.fillStyle = b.grey ? '#808080' : '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = LW;
    ctx.beginPath(); ctx.arc(ps.ex[i], ps.ey[i], Math.max(r, 0.5), 0, Math.PI * 2); ctx.fill(); if (!b.grey) ctx.stroke();
  }
  if (o.showNodes) { ctx.fillStyle = '#e23b2e'; for (let i = 0; i < segs.length; i++) if (ps.g[i] > 0) ctx.fillRect(ps.ex[i] - 0.5, ps.ey[i] - 0.5, 1, 1); }
  plant.leafPos = leafPos;
  return ps;
}
