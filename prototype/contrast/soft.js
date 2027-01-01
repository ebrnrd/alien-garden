// Softer contrast on light leaves and stems: the three strengths the user chose from. "Softer" (0.4) was approved on 2027-01-01 and is in the generator: LeafColor.soften.
// A leaf or stem that is mainly light keeps its light colour. Its dark colour, used for marks, shading and edges, may only be so much darker:
// a darker one is lifted, and takes on some colour so that it doesn't turn grey. Mainly dark leaves and stems stay as they are,
// but fleshy leaves always count as light: their shading leaves most of the body light on both grounds.
'use strict';
const Soft = (() => {
  const LC = LeafColor;
  // most: the largest difference in brightness allowed, 0..1. Leaves and stems never have less than about 0.29 (LeafColor.GAP), wood 0.16
  const STEPS = { little: ['A little softer', 0.48], medium: ['Softer', 0.4], lot: ['Much softer', 0.32] };
  const pair = LC.soften; LC.soften = c => c;      // this page softens the plants itself, so the generator must not do it again
  const lightLeaf = p => p.lg.s.ground === 'light' || !!p.lg.flesh;
  // a copy of a grown plant with softer colours. The leaves and each kind of stem are judged apart: they can share a pair and use it the other way round
  function plant(p, most) {
    const q = Object.create(p); if (lightLeaf(p)) q.lg = { ...p.lg, c: pair(p.lg.c, most) };
    q.look = { ...p.look }; for (const k of ['woody', 'herbaceous', 'fleshy']) { const l = p.look[k]; if (l && l.ground === 'light') q.look[k] = { ...l, c: pair(l.c, most) }; }
    return q;
  }
  return { STEPS, pair, plant, lightLeaf };
})();
if (typeof module !== 'undefined') module.exports = Soft;
