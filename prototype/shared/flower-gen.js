// Rolls a flat flower seen from the front: its outline, petals, rings, heart, pattern and colours.
// The weights here know nothing of the habitat; opts.bias (from FlowerHabitat) multiplies them.
'use strict';
const FlowerGen = (() => {
  const LC = typeof LeafColor !== 'undefined' ? LeafColor : require('./leaf-color.js');
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  function keyed(seed) { const R = k => { let h = 2166136261 ^ Math.imul(seed | 0, 374761393); for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 2654435761); return ((h ^ h >>> 15) >>> 0) / 4294967296; }; R.in = (k, a, b) => mix(a, b, R(k)); return R; }
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  // the habitat's nudge: weights times the multipliers of one part (look, petal, pattern, harmony, hold); no bias, no change
  const nudge = (w, o, part) => { const b = o.bias && o.bias[part]; return b ? Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x * (b[k] ?? 1)])) : w; };

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w), liked = (what, v) => typeof PlantGen === 'undefined' ? 1 : PlantGen.liked(what, v);
  // the outline seen from the front: [name, weight]
  // Side-view flowers: their profile is what makes them. [name, weight, how they hold themselves: up, side, down]
  const SIDE = { trumpet: ['Trumpet', 1.3, { up: 2, side: 2, down: 0.6 }], tube: ['Long tube', 1, { up: 0.6, side: 2, down: 1.4 }], bell: ['Bell', 1.3, { up: 0.3, side: 0.6, down: 3 }], tulip: ['Tulip', 1.2, { up: 4, side: 0.6, down: 0 }],
    urn: ['Urn', 0.8, { down: 3, side: 0.5 }], swept: ['Swept back', 0.9, { down: 2.4, side: 1 }], snap: ['Two lips', 1, { side: 4 }], lantern: ['Lantern', 0.7, { down: 3, side: 0.3 }], tassel: ['Tassel', 0.8, { up: 1.5, side: 1.5, down: 0.6 }] };
  const LOOKS = { open: ['Open petals', 2.4], star: ['Joined star', 1], round: ['Joined round', 0.9], rays: ['Many rays', 1.4], pinwheel: ['Pinwheel', 0.9], pompon: ['Spiral pompon', 0.8], ring: ['Floating ring', 0.6], layered: ['Layered', 1.2], spider: ['Spider', 0.8], lipped: ['Lipped', 1], cupped: ['Deep cup', 1] };
  const SIDE_SHARE = 0.36, raw = T => Object.fromEntries(Object.entries(T).map(([k, x]) => [k, x[1]])), total = w => Object.values(w).reduce((a, b) => a + b, 0);
  // the user's say goes over front and side views together, so one of them can be left without any
  const told = () => typeof PlantGen !== 'undefined' && PlantGen.told('flook') && [LOOKS, SIDE].some(T => Object.keys(T).some(k => liked('flook', k) > 0)), weights = (T, o) => { const w = nudge(raw(T), o, 'look'); return told() ? Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x * liked('flook', k)])) : w; };
  // the share of side-view flowers follows from the looks: a habitat that favours tubes and bells gets more of them
  const sideShare = o => { if (!o.bias && !told()) return SIDE_SHARE; const s = SIDE_SHARE * total(weights(SIDE, o)) / total(raw(SIDE)), f = (1 - SIDE_SHARE) * total(weights(LOOKS, o)) / total(raw(LOOKS)); return s / (s + f); };
  // the chance of a side view and of each look
  const odds = bias => { const o = { bias }, side = sideShare(o), look = {}; for (const [T, p] of [[LOOKS, 1 - side], [SIDE, side]]) { const w = weights(T, o), t = total(w) || 1; for (const k in w) look[k] = p * w[k] / t; } return { side, look }; };
  const HEARTS = { disc: 'Seed disc', stamens: 'Stamens', brush: 'Brush', club: 'Knob', orb: 'Pearl', star: 'Star', none: 'Bare' };
  const HARMONY = { near: 'Neighbours', opposite: 'Opposites', pale: 'With near-white', triad: 'Far apart' }, STRENGTH = { electric: 'Electric', rich: 'Rich', soft: 'Soft' };
  // Colours: the petal's, a second for patterns, the heart's, and for each of them its own shadow: the same colour made darker, never near-black,
  // so shading and edges stay soft. It is never lighter than 0.7, or a pale flower would lose its edge on the white. A shadow keeps its colour's hue, slid a little away from yellow so yellows don't turn olive.
  // The petal's hue comes from the stem's, by a colour-wheel rule, so the flower always belongs to its plant: [name, weight, turns from the stem's hue in degrees]
  const RULES = { complement: ['Complementary (opposite)', 2, [180]], split: ['Split complementary', 2, [150, -150]], triad: ['Triad', 1.5, [120, -120]], square: ['Square', 1, [90, -90]], neighbour: ['Neighbour', 2, [35, -35]] };
  // o.stemHue: the hue of the stem the flower grows on (0..360). Without it (no plant yet) the hue is free. o.rule fixes the rule.
  // (the rule's draw is spread out with * 997 % 1: neighbouring seeds draw close numbers for one key)
  function colours(R, o = {}) {
    const rule = o.stemHue == null ? '' : o.rule || pick(say(o.fruit ? 'urule' : 'frule', Object.fromEntries(Object.entries(RULES).map(([k, x]) => [k, x[1]]))), R('crule') * 997 % 1), turns = rule ? RULES[rule][2] : [0];
    const str = o.strength || pick(say('fstrength', { electric: 6, rich: 2.6, soft: 1.2 }), R('cs')), har = o.harmony || pick(say('fharmony', nudge({ near: 3.2, opposite: 2, pale: 1.6, triad: 2 }, o, 'harmony')), R('ch')), h = o.hue ?? (rule ? (o.stemHue + turns[Math.floor(R('cturn') * turns.length)] + R.in('cjit', -8, 8) + 720) % 360 : R('chue') * 360), sg = R('csg') < 0.5 ? -1 : 1;
    const top = q => { let b = 0, at = 0.7; for (let L = 0.6; L < 0.95; L += 0.02) { const c = LC.most(L, q); if (c > b) { b = c; at = L; } } return at; }, share = { electric: 1, rich: 0.82, soft: 0.42 }[str], C = (L, q, k = 1) => LC.hex(L, LC.most(L, q) * 0.98 * share * k, q);
    const L1 = clamp(top(h) + (str === 'soft' ? 0.12 : R.in('cl', 0, 0.06)), 0.64, 0.93), away = ((h - 105 + 540) % 360) - 180, hd = h + (Math.abs(away) < 12 ? -1 : Math.sign(away)) * R.in('chd', 18, 62), Ld = clamp(L1 - R.in('cld', 0.34, 0.48), 0.25, 0.44);      // shadows slide away from yellow (orange to red, green to blue), so they stay a colour instead of turning brown or grey
    const h2 = har === 'near' ? h + sg * R.in('c2', 40, 85) : har === 'opposite' ? h + R.in('c2', 150, 210) : har === 'triad' ? h + sg * R.in('c2', 100, 140) : h + R.in('c2', -40, 40), L2 = har === 'pale' ? 0.95 : clamp(top(h2) + 0.03, 0.66, 0.94);
    const warm = R('chw') < 0.55, hh = warm ? R.in('chh', 65, 105) : h2 + 180 * (R('chi') < 0.5), Lh = warm ? 0.87 : clamp(top(hh) + 0.04, 0.7, 0.93), gh = R('cg') < 0.7 ? R.in('cgh', 118, 150) : h + R.in('cgx', -35, 35), gL = R.in('cgl', 0.7, 0.8), gc = LC.most(gL, gh) * R.in('cgc', 0.35, 0.6);
    const drop = R.in('cdrop', 0.17, 0.25), shade = (L, c, q) => { const a = ((q - 105 + 540) % 360) - 180, hq = q + (Math.abs(a) < 50 ? Math.sign(a || -1) * 10 : 0), Ls = clamp(L - drop, 0.3, 0.7); return LC.hex(Ls, Math.min(LC.most(Ls, hq) * 0.98, Math.max(c, 0.02) * 1.05), hq); };
    const c1 = LC.most(L1, h) * 0.98 * share, c2 = har === 'pale' ? 0.03 : LC.most(L2, h2) * 0.98 * share, ch = LC.most(Lh, hh) * 0.95;
    return { rule, hue: h, strength: str, harmony: har, dark: shade(L1, c1, h), dark2: har === 'pale' ? shade(L2, Math.max(0.03, c1 * 0.35), h) : shade(L2, c2, h2), darkHeart: shade(Lh, ch, hh), main: C(L1, h), second: har === 'pale' ? LC.hex(L2, 0.03, h2) : C(L2, h2), heart: LC.hex(Lh, ch, hh), line: LC.hex(0.94, 0.04, h2), green: [shade(gL, gc, gh), LC.hex(gL, gc, gh)] };
  }

  function roll(seed, o = {}) {
    const R = keyed(seed), view = o.look ? (SIDE[o.look] ? 'side' : 'front') : o.view || (R('view') < sideShare(o) ? 'side' : 'front');
    if (view === 'side') return rollSide(R, seed, o);
    const look = o.look || pick(weights(LOOKS, o), R('lo'));
    const N = w => +pick(w, R('n'));
    let n = look === 'rays' ? Math.round(R.in('n', 11, 22)) : look === 'pompon' ? Math.round(R.in('n', 16, 34)) : look === 'lipped' ? N({ 3: 1, 5: 2, 6: 0.6 }) : look === 'spider' ? N({ 4: 1, 5: 1.5, 6: 1, 8: 0.6, 9: 0.4 }) : N({ 1: 0.1, 2: 0.3, 3: 1.4, 4: 1.3, 5: 2.2, 6: 1.5, 7: 0.6, 8: 0.9, 11: 0.4, 13: 0.4 });
    const shapes = { rays: { strap: 2, oval: 1, point: 1.4, spoon: 0.6, tail: 0.5 }, spider: { thread: 3, tail: 1 }, pompon: { round: 2, point: 1, oval: 1, heart: 0.6 }, cupped: { round: 3, heart: 1, fan: 1 }, star: { point: 1 }, round: { round: 1 } }[look] || { round: 1.6, oval: 1.6, point: 1.8, strap: 0.8, spoon: 1, fan: 1.1, kite: 0.8, tail: 1.1, heart: 1.1, thread: 0.3 };
    const petal = pick(say('fpetal', nudge(shapes, o, 'petal')), R('pe')), joined = look === 'star' || look === 'round' || (look === 'ring' && R('rj') < 0.4), few = n < 3 && !joined;
    if (joined && n < 3) n = 5;
    const natural = Math.PI / Math.max(n, 3) * (look === 'cupped' ? 1.15 : 0.62), wide = petal === 'thread' ? 0.03 : look === 'pompon' ? R.in('wi', 0.25, 0.45) : clamp(natural * mix(0.55, 1.7, R('wi')) + (few ? 0.2 : 0), 0.05, 0.75);
    // One standout detail per flower, as with the leaves: a bold pattern, a special petal edge, a detailed heart, or extra parts (sepals, a cup, a second ring). The rest stays plain or mild.
    const star = o.star || (o.pattern && o.pattern !== 'plain' ? 'pattern' : o.heart && !['club', 'none', 'orb'].includes(o.heart) ? 'heart' : pick(say('fstar', { pattern: 3, edge: 1.1, heart: 1.4, extra: 1.1, none: 1.2 }), R('star')));
    const pattern = o.pattern || (star !== 'pattern' ? (R('pm') < 0.4 ? pick(say('fpattern', nudge({ tip: 2, base: 1.2, eye: 1, other: n % 2 === 0 ? 1 : 0, half: 0.4 }, o, 'pattern')), R('pa')) : 'plain') : pick(say('fpattern', nudge({ plain: 0, tip: 2.4, base: 1.2, stripes: 1.7, band: 1.1, rim: 1.3, rings: 0.9, eye: 1.1, arrows: 0.6, half: 0.5, other: n % 2 === 0 ? 1 : 0, dots: 0.9, flame: 1 }, o, 'pattern')), R('pa')));
    const loose = !['pompon', 'star', 'round'].includes(look), twist = look === 'pinwheel' ? R.in('tw', 0.5, 1.4) : look === 'spider' ? R.in('tw', 0.6, 2.2) : R('tw') < 0.12 ? R.in('tw', 0.15, 0.45) : 0;
    const w0 = { k: 0, n, len: 1, r0: look === 'ring' ? R.in('r0', 0.35, 0.6) : 0, wide, petal, phase: 0, twist: twist * (R('tws') < 0.5 ? -1 : 1), curl: look === 'spider' ? 2 : 1.3, dir: R('dir') < 0.5 ? -1 : 1,
      fused: joined ? 1 : look === 'open' && R('fu') < 0.18 ? R.in('fu2', 0.25, 0.55) : 0, sharp: look === 'star', lobe: look === 'star' ? R.in('lb', 0.45, 0.8) : joined ? R.in('lb', 0.05, 0.25) : 0,
      notch: ['round', 'fan', 'strap', 'spoon', 'heart'].includes(petal) && loose ? (star === 'edge' && R('no') < 0.4 ? R.in('no2', 0.45, 0.7) : R('no') < 0.3 ? R.in('no2', 0.08, 0.25) : 0) : 0,
      fringe: star === 'edge' && (petal === 'fan' || petal === 'strap') && R('fr') < 0.6 ? R.in('fr2', 0.12, 0.3) : 0, teeth: 2 * Math.round(R.in('te', 1.5, 3)), scallop: star === 'edge' && loose && R('sc') < 0.3 ? R.in('sc2', 0.06, 0.12) : 0,
      hole: star === 'edge' && loose && wide > 0.18 && R('ho') < 0.3, bead: star === 'edge' && petal === 'thread' ? R.in('be2', 0.05, 0.09) : 0, lip: look === 'lipped' ? R.in('li', 0.5, 1) : 0, uneven: R('un') < 0.12 ? R.in('un2', 0.15, 0.35) : 0.03,
      spiral: look === 'pompon', inner: R.in('in', 0.2, 0.4), role: 0, pattern };
    if (look === 'cupped') { w0.len = R.in('len', 0.7, 0.9); }
    const whorls = [];
    // green sepals behind the petals
    if (look !== 'pompon' && star === 'extra' && R('se') < 0.45) whorls.push({ ...w0, k: 9, n: w0.n, phase: 0.5, petal: 'point', len: R.in('sl', 0.45, 0.85) * (look === 'ring' ? 1.4 : 1), r0: 0, wide: R.in('sw', 0.08, 0.18), fused: 0, lobe: 0, notch: 0, fringe: 0, scallop: 0, hole: false, bead: 0, twist: w0.twist * 0.6, role: 3, pattern: 'plain', lip: 0 });
    // a floating ring never floats on nothing: thin spokes from the middle hold it, or each of its petals runs on inward, narrowing, under the heart
    // (same colour and pattern as the ring). Drawn behind the ring.
    const support = look === 'ring' ? o.support || pick({ spokes: 1, tails: 1.3 }, R('sup')) : '';
    if (support === 'spokes') whorls.push({ ...w0, k: 8, n: joined ? Math.round(R.in('spn', 3, 7)) : w0.n, phase: joined ? 0 : w0.phase, petal: 'thread', len: w0.r0 + 0.08, r0: 0, wide: R.in('spw', 0.03, 0.05), fused: 0, lobe: 0, notch: 0, fringe: 0, scallop: 0, hole: false, bead: 0, lip: 0, uneven: 0.02, pattern: 'plain' });
    if (support === 'tails') whorls.push({ ...w0, k: 8, petal: 'fan', len: w0.r0 + R.in('tal', 0.18, 0.3), r0: 0, wide: w0.wide * R.in('taw', 0.6, 0.85) * (joined ? 0.7 : 1), fused: 0, lobe: 0, notch: 0, fringe: 0, scallop: 0, hole: false, bead: 0, lip: 0 });
    whorls.push(w0);
    const layers = look === 'layered' ? Math.round(R.in('la', 2, 3.4)) : star === 'extra' && (look === 'rays' || look === 'open') && R('la') < 0.4 ? 2 : 1;
    for (let i = 1; i < layers; i++) { const u = i / layers; whorls.push({ ...w0, k: i, len: mix(1, 0.35, u), phase: (i % 2) / 2, wide: w0.wide * mix(1, 0.8, u), role: R('lr' + i) < 0.3 ? 1 : 0, hole: false, bead: 0, lip: w0.lip * (1 - u) }); }
    // a cup in the middle, in the second colour, as in a daffodil
    if (!joined && look !== 'pompon' && star === 'extra' && R('co') < 0.4) whorls.push({ ...w0, k: 7, n: Math.round(R.in('co3', 6, 10)), len: R.in('co4', 0.2, 0.38), r0: 0, wide: 0.5, petal: 'round', fused: 1, lobe: R.in('co5', 0.05, 0.3), notch: 0, fringe: 0, scallop: 0, hole: false, bead: 0, twist: 0, lip: 0, role: 1, pattern: 'plain', spiral: false });

    // a plain heart is a simple ball or disc; a detailed one has stamens, a brush, seeds or a star
    let kind = o.heart || (star === 'heart' ? pick({ disc: look === 'rays' ? 3 : 1, stamens: 2.4, brush: 0.8, star: 0.8, orb: look === 'ring' ? 2 : 0.3 }, R('he')) : pick({ club: 2.4, disc: look === 'rays' ? 3 : 0.8, orb: look === 'ring' ? 3 : 0.6, none: look === 'pompon' ? 4 : look === 'cupped' ? 1.5 : 0.5 }, R('he')));
    let heart;
    if (kind === 'disc') heart = { kind, r: R.in('hr', 0.15, look === 'rays' ? 0.45 : 0.32), n: Math.round(R.in('hn', 20, 60)), rim: star === 'heart' && R('hm') < 0.5 ? R.in('hm2', 0.5, 0.85) : 2, seeds: star === 'heart' };
    else if (kind === 'orb' && star !== 'heart') heart = { kind, r: R.in('hr', 0.12, 0.2), ring: 0 };
    else if (kind === 'orb') heart = { kind, r: R.in('hr', 0.1, 0.2), ring: R('hg') < 0.4 ? Math.round(R.in('hg2', 5, 10)) : 0 };
    else if (kind === 'stamens' || kind === 'brush') { const br = kind === 'brush'; heart = { kind, n: Math.round(br ? R.in('hn', 18, 36) : R.in('hn', 4, 9)), len: br ? R.in('hl', 0.5, 1.1) : R.in('hl', 0.3, 0.7), curl: (R('hc') - 0.5) * (br ? 0.6 : 1.4), r: br ? 0.02 : R.in('hr', 0.03, 0.06), messy: br ? 0.8 : 0.2, lay: br ? 3 : 1, pit: R('hp') < 0.4 ? R.in('hp2', 0.06, 0.12) : 0 }; heart.reach = heart.len + heart.r; }
    else if (kind === 'club') heart = { kind, r: R.in('hr', 0.08, 0.16) };
    else if (kind === 'star') heart = { kind, r: R.in('hr', 0.15, 0.3), n: Math.round(R.in('hn', 4.5, 8.4)) };
    else heart = { kind };
    heart.lineInk = R('hi') < 0.6 ? 4 : 2;
    const paint = { shade: o.shade || pick({ soft: 2.4, valley: 1.6, crease: 1.4, fold: 1.4, pleat: 1.1, fade: 1, puffy: 1.2, flat: 0.5 }, R('sh')), form: o.form || (look === 'pompon' ? 'dome' : look === 'cupped' ? 'bowl' : pick({ flat: 3, bowl: 1.6, dome: 0.8 }, R('fm'))),
      throat: look === 'cupped' ? R.in('th', 0.5, 0.8) : R('th') < 0.25 ? R.in('th', 0.3, 0.6) : 0, k: R.in('k', 0.6, 0.95), folds: Math.round(R.in('fo', 2, 5)), ground: R('gr') < 0.12 ? 'dark' : 'light',
      a: R.in('pa1', 0.35, 0.68), soft: R('pa2') < 0.3 ? 0.02 : R.in('pa3', 0.2, 0.45), n: Math.round(R.in('pa4', 1.6, 4.4)), w: R.in('pa5', 0.18, 0.42) };
    return { seed, look, star, support, petal, n, whorls, heart, heartKind: kind, lip: w0.lip, layers, pattern, paint, c: colours(R, o), spin: R('sn') * 6.283 };
  }
  function rollSide(R, seed, o) {
    const look = o.look || pick(weights(SIDE, o), R('lo')), hold = o.hold || pick(nudge(SIDE[look][2], o, 'hold'), R('hold'));
    const star = o.star || (o.pattern && o.pattern !== 'plain' ? 'pattern' : pick(say('fstar', { pattern: 3, edge: 1.2, heart: 1.3, extra: 1.1, none: 1.2 }), R('star')));
    // lengthwise stripes and coloured mouths read best on a profile
    const pattern = o.pattern || (star !== 'pattern' ? (R('pm') < 0.4 ? pick(say('fpattern', nudge({ tip: 2.4, base: 1.4, band: 0.8 }, o, 'pattern')), R('pa')) : 'plain') : pick(say('fpattern', nudge({ tip: 2.4, base: 1.4, stripes: 2.2, band: 1.2, rim: 1, rings: 1.2, dots: 0.8, flame: 0.8, half: 0.5, arrows: 0.5 }, o, 'pattern')), R('pa')));
    const body = { shape: { trumpet: 'trumpet', tube: 'tube', bell: 'bell', urn: 'urn', lantern: 'lantern', tassel: 'cup', snap: 'trumpet', tulip: 'cup', swept: 'cup' }[look], w0: R.in('w0', 0.05, 0.09), w1: 0.3, p: R.in('p', 2.5, 5), bulge: 0, bend: (R('bd') - 0.5) * 0.2 };
    const s = { kind: look, len: 1, body, lobes: null, stamens: null, spur: null, calyx: 0, sepals: 0, pistil: 0 };
    if (look === 'trumpet') { body.w1 = R.in('w1', 0.3, 0.52); s.lobes = { k: R('lk') < 0.6 ? 3 : 2, depth: R.in('ld', 0.06, 0.2), sharp: R('ls') < 0.5 }; }
    if (look === 'tube') { s.len = R.in('len', 1, 1.3); body.w1 = R.in('w1', 0.1, 0.2); body.bulge = R.in('bu', 0.02, 0.08); s.lobes = { k: 3, depth: R.in('ld', 0.04, 0.12), sharp: R('ls') < 0.5 }; }
    if (look === 'bell') { s.len = R.in('len', 0.8, 1); body.w0 = R.in('w0', 0.08, 0.14); body.w1 = R.in('w1', 0.32, 0.46); s.lobes = { k: R('lk') < 0.5 ? 3 : 4, depth: R.in('ld', 0.08, 0.28), sharp: R('ls') < 0.6 }; }
    if (look === 'urn') { s.len = R.in('len', 0.75, 0.95); body.w0 = R.in('w0', 0.08, 0.12); body.bulge = R.in('bu', 0.22, 0.34); body.w1 = R.in('w1', 0.05, 0.12); s.lobes = { k: 3, depth: R.in('ld', 0.03, 0.08), sharp: true }; }
    if (look === 'lantern') { s.len = R.in('len', 0.9, 1.15); body.w0 = R.in('w0', 0.05, 0.08); body.w1 = R.in('w1', 0.34, 0.5); s.lobes = { k: 3, depth: 0.05, sharp: true }; }
    if (look === 'tassel') { s.len = R.in('len', 0.4, 0.55); body.w1 = R.in('w1', 0.16, 0.24); s.lobes = { k: 3, depth: R.in('ld', 0.1, 0.25), sharp: true }; s.stamens = { n: Math.round(R.in('sn', 9, 22)), from: 0.4, len: R.in('sl', 0.55, 1), spread: R.in('sp', 0.6, 1.8), curl: R.in('sc', -0.6, 0.6), r: R.in('sr', 0.025, 0.045) }; }
    if (look === 'snap') { s.len = R.in('len', 0.6, 0.75); body.w0 = R.in('w0', 0.05, 0.07); body.bend = -R.in('bd2', 0.1, 0.25); Object.assign(s, { puff: R.in('pf', 0.06, 0.1), hood: R.in('ho', 0.03, 0.08), lip: R.in('li', 0.15, 0.24), gap: R.in('gap', 0.12, 0.22), lipRole: R('lr') < 0.35 ? 1 : 0 }); }
    if (look === 'tulip') { Object.assign(s, { petal: pick({ point: 2, oval: 1.5, kite: 0.8, round: 0.8 }, R('pe')), pw: R.in('pw', 0.24, 0.34), spread: R.in('sp', 0.04, 0.2) }); }
    if (look === 'swept') { s.len = R.in('len', 0.25, 0.4); body.w0 = 0.07; body.w1 = 0.035; Object.assign(s, { petals: R('pn') < 0.6 ? 3 : 2, petal: pick({ oval: 2, point: 1.5, strap: 1, tail: 0.6 }, R('pe')), plen: R.in('pl', 0.7, 1.05), pw: R.in('pw', 0.12, 0.2), spread: R.in('sp', 0.4, 1.1), lean: R.in('le', -0.25, 0.25), curl: R.in('cu', -0.5, 0.5) }); }
    // every side flower sits on a short, softly bending stalk
    s.stalk = { len: R.in('stl', 0.18, 0.4), turn: (R('stt2') - 0.5) * 0.9, w: R.in('stw', 0.028, 0.04) };
    // the one standout detail
    if (star === 'edge') { if (s.lobes) Object.assign(s.lobes, { depth: Math.min(0.45, s.lobes.depth * 2.2 + 0.08), k: s.lobes.k + (R('lk2') < 0.4 ? 2 : 0) }); if (R('spr') < 0.6 || !s.lobes) s.spur = { len: R.in('spl', 0.35, 0.8), turn0: R.in('st0', -0.5, 0.5), turn: R.in('stt', -1.6, 1.6) }; }
    if (star === 'heart' && look !== 'tassel') { if (R('pi') < 0.4) s.pistil = R.in('pil', 0.2, 0.5); else s.stamens = { n: Math.round(R.in('sn', 3, 6)), from: 0.5, len: R.in('sl', 0.2, 0.5), spread: R.in('sp', 0.15, 0.6), curl: R.in('sc', -0.4, 0.4), r: R.in('sr', 0.03, 0.05) }; }
    if (star === 'extra' || R('cx') < 0.25) { s.calyx = R.in('cal', 0.1, 0.18); s.sepals = star === 'extra' ? 2 : 0; s.slen = R.in('sel', 0.2, 0.4); }
    const paint = { shade: o.shade || (look === 'lantern' ? 'pleat' : pick({ soft: 2.4, valley: 1.2, crease: 1.6, fold: 0.6, pleat: 1, fade: 1, puffy: 0.8, flat: 0.4 }, R('sh'))), form: 'flat', throat: 0, k: R.in('k', 0.6, 0.95), folds: Math.round(R.in('fo', 3, 6)), ground: R('gr') < 0.1 ? 'dark' : 'light',
      a: R.in('pa1', 0.35, 0.68), soft: R('pa2') < 0.3 ? 0.02 : R.in('pa3', 0.2, 0.45), n: Math.round(R.in('pa4', 1.6, 3.4)), w: R.in('pa5', 0.18, 0.42) };
    // how it is held: up, to the side, or hanging. Angles on screen: -90 up, 0 right, 90 down.
    const sg = R('df') < 0.5 ? -1 : 1, deg = hold === 'up' ? -90 + sg * R.in('d1', 0, 25) : hold === 'side' ? (sg < 0 ? 180 : 0) + sg * R.in('d1', -10, 30) : 90 + sg * R.in('d1', 0, 22);
    return { seed, view: 'side', look, hold, star, side: s, pattern, paint, lineInk: R('hi') < 0.6 ? 4 : 2, whorls: [], heart: { kind: 'none' }, heartKind: 'none', n: 1, layers: 1, c: colours(R, o), rest: { angle: deg * Math.PI / 180 }, spin: 0 };
  }
  const describe = f => f.view === 'side' ? ['side: ' + SIDE[f.look][0].toLowerCase(), f.hold, f.side.lobes ? f.side.lobes.k + ' lobes' : '', f.side.spur ? 'spur' : '', f.side.calyx ? (f.side.sepals ? 'sepals' : 'calyx') : '', f.side.stamens && f.side.stamens.n ? 'stamens' : '', f.side.pistil ? 'pistil' : '', f.pattern === 'plain' ? '' : FlowerRender.PATTERNS[f.pattern].toLowerCase()].filter(Boolean).join(', ') : [LOOKS[f.look][0].toLowerCase(), f.n + ' ' + f.petal, f.layers > 1 ? f.layers + ' layers' : '', f.support ? 'held by ' + f.support : '', f.whorls.some(w => w.k === 9) ? 'sepals' : '', f.whorls.some(w => w.k === 7) ? 'cup' : '', f.pattern === 'plain' ? '' : FlowerRender.PATTERNS[f.pattern].toLowerCase(), HEARTS[f.heartKind].toLowerCase()].filter(Boolean).join(', ');
  return { VIEWS: { front: 'Front view', side: 'Side view' }, SIDE: Object.fromEntries(Object.entries(SIDE).map(([k, x]) => [k, x[0]])), LOOKS: Object.fromEntries(Object.entries(LOOKS).map(([k, x]) => [k, x[0]])), HEARTS, HARMONY, STRENGTH, RULES: Object.fromEntries(Object.entries(RULES).map(([k, x]) => [k, x[0]])), TURNS: Object.fromEntries(Object.entries(RULES).map(([k, x]) => [k, { w: x[1], turns: x[2] }])), roll, odds, colours, keyed, describe };
})();
if (typeof module !== 'undefined') module.exports = FlowerGen;
