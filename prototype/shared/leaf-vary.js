// Differences between the leaves of one plant. Every leaf has a fixed place, 0 at the bottom (oldest) to 1 at the top
// (youngest); the plant decides what changes along the way. The place never changes, so a leaf is prepared only once.
'use strict';
const LeafVary = (() => {
  const LR = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js'), { hash } = LR, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  // the showy changes; size, tone and angle always vary a little
  const CHANGES = { form: 'Simpler toward one end', narrow: 'Narrower toward one end', pattern: 'Pattern spreads', flush: 'Swapped colours on top', odd: 'Odd ones out' };
  const SIZE = { taper: 5, top: 1.4, belly: 2, even: 1.2 };
  const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  function roll(R, g, opts = {}) {
    const b = g.b, w = { size: pick(SIZE, R('wsz')), least: R.in('wsl', 0.4, 0.85), uneven: R('wun') < 0.75 ? R.in('wu2', 0.03, 0.12) : R.in('wu2', 0.12, 0.28), tone: R('wto') < 0.45 ? R.in('wt2', 0.25, 0.6) * (R('wt3') < 0.75 ? -1 : 1) : 0,      // below 0: lighter toward the top
      lift: R.in('wli', 0, 0.55), up: R('wup') < 0.5, amount: R.in('wam', 0.6, 1), n: 0 };      // up: the simple end is the top
    const can = { form: g.str !== 'single' && g.str !== 'pair' || b.cut > 0.25 || b.holes !== 'none' || b.tip === 'fork', narrow: !g.flesh && b.kind === 'long' && b.asp > 0.12, pattern: g.d.pat !== 'none', flush: true, odd: true };
    const P = { form: 0.42, narrow: 0.18, pattern: 0.3, flush: 0.07, odd: 0.1 }; let room = R('wro') < 0.75 ? 1 : 2;
    for (const k of Object.keys(P).sort((x, y) => R('wo' + x) - R('wo' + y))) if (opts.within ? k === opts.within && can[k] : can[k] && room > 0 && R('w' + k) < P[k]) { w[k] = true; room--; w.n++; }
    if (w.odd) { w.often = R.in('wof', 0.1, 0.3); w.how = g.d.pat !== 'none' && R('woh') < 0.45 ? 'plain' : 'swap'; }
    w.from = R('wfr') < 0.5 ? 'centre' : 'base';
    return w;
  }

  // The leaf at place p. Gives its own traits (g), its size as a share of the plant's biggest leaf, how much darker or
  // lighter it is, and how far it opens from the stem (1 = as the plant says).
  function at(g0, p, leaf = 0) {
    const w = g0.w, r = k => hash(leaf, k, g0.seed + 77) * 2 - 1, g = { ...g0, b: { ...g0.b }, d: { ...g0.d }, s: { ...g0.s }, lay: g0.lay && { ...g0.lay } }, b = g.b, d = g.d;
    let shrink = 1; const full = clamp((w.up ? 1 - p : p) * 1.25 + r(1) * 0.06), q = mix(1 - w.amount, 1, full);      // 1: the plant's full leaf, toward 0: its simplest
    if (w.form) {
      b.cut = q < 0.2 ? 0 : b.cut * q; if (q < 0.4) b.holes = 'none'; if (b.tip === 'fork' || b.tip === 'notch') { b.tipd *= q; if (q < 0.25) b.tip = 'plain'; } if (q < 0.3 && b.edge !== 'smooth') b.edge = 'smooth';
      if (g.str !== 'single') { g.lay.few = q; if (g.str === 'feather2' && q < 0.55) g.str = 'feather'; if (g.str === 'trio2' && q < 0.5) g.str = 'trio'; if (q < 0.42 && ['feather', 'fan', 'wheel', 'fork'].includes(g.str)) g.str = 'trio'; if (q < 0.18) g.str = 'single';
        if (g.str !== g0.str && (g.str === 'trio' || g.str === 'single')) shrink = g.str === 'trio' ? 0.68 : 0.6; }      // fewer blades, so each would come out too big
    }
    if (w.narrow) b.asp *= mix(0.4, 1, q);
    if (w.pattern) {
      if (q < 0.14) d.pat = 'none'; else if (d.pat === 'half' || d.pat === 'sym') { if (q < 0.5) d.pat = 'none'; }
      else if (d.where === 'all') { if (q < 0.94) { d.where = w.from; d.lim = w.from === 'centre' ? 1 - q : q * 0.95; d.rag = Math.max(d.rag, 0.12); } }
      else if (d.where === 'centre' || d.where === 'tip') d.lim = mix(0.92, d.lim, q); else if (d.where === 'edge' || d.where === 'base') d.lim = mix(0.05, d.lim, q); else d.cover *= q;
    }
    const swap = () => { g.s.ground = g.s.ground === 'dark' ? 'light' : 'dark'; };
    if (w.flush && p + r(2) * 0.06 > 0.72) swap();
    if (w.odd && hash(leaf, 3, g0.seed + 77) < w.often) { if (w.how === 'plain') d.pat = 'none'; else swap(); }
    const size = w.size === 'taper' ? mix(1, w.least, p) : w.size === 'top' ? mix(w.least, 1, p) : w.size === 'belly' ? mix(w.least, 1, Math.sin(Math.PI * clamp(p * 0.8 + 0.12))) : 1;
    return { g, size: shrink * size * (1 + r(4) * w.uneven), tone: w.tone * (p * 2 - 1), open: 1 + w.lift * (0.5 - p) * 1.4 };
  }
  const describe = w => Object.keys(CHANGES).filter(k => w[k]).map(k => k === 'odd' ? (w.how === 'plain' ? 'some leaves plain' : 'some leaves with swapped colours') : k === 'flush' ? 'swapped colours on top' : k === 'form' ? 'simpler toward the ' + (w.up ? 'top' : 'bottom') : k === 'narrow' ? 'narrower toward the ' + (w.up ? 'top' : 'bottom') : 'pattern spreads toward the ' + (w.up ? 'bottom' : 'top')).concat({ taper: 'smaller toward the top', top: 'bigger toward the top', belly: 'biggest in the middle', even: 'one size' }[w.size]).join(', ');
  return { CHANGES, roll, at, describe };
})();
if (typeof module !== 'undefined') module.exports = LeafVary;
