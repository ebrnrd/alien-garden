// Rolls a fruit: its form, skin, how it opens, its two ends and its colours. The habitat and the flower it grew from nudge it from outside (fruit-habitat.js: opts.bias, opts.parts).
// Fruit here means whatever holds the seeds: berries, pods, gourds, husks, winged seeds, and forms no Earth plant has.
'use strict';
const FruitGen = (() => {
  const LC = typeof LeafColor !== 'undefined' ? LeafColor : require('./leaf-color.js'), FG = typeof FlowerGen !== 'undefined' ? FlowerGen : require('./flower-gen.js');
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };
  // the form: [name, weight, is it a strong form (then the skin stays quiet)]
  const FORMS = {
    round: ['Round', 1.5, 0], flat: ['Squat', 1.2, 0], egg: ['Egg', 1.1, 0], heart: ['Heart', 1, 0], pear: ['Pear', 1.1, 0], long: ['Long', 1.1, 0], spindle: ['Spindle', 0.8, 0], gourd: ['Gourd', 1, 0], horn: ['Horn', 0.9, 0],
    lumpy: ['Lumpy', 0.8, 1], cluster: ['Cluster', 1.2, 1], pod: ['Pod', 1, 1], beads: ['Beads', 0.8, 1], coil: ['Coil', 0.7, 1], hand: ['Fingers', 0.7, 1], winged: ['Winged', 0.7, 1], head: ['Seed head', 0.7, 1], ring: ['Ring', 0.5, 1], stack: ['Stack', 0.6, 1], cage: ['Cage', 0.6, 1],
  };
  const OPENS = { none: 'Closed', seam: 'Split along its side', husk: 'Opened at the end', windows: 'Windows' }, CAPS = { none: 'Bare', star: 'Sepals', cup: 'Cup' }, ENDS = { none: 'Plain', crown: 'Crown', tuft: 'Tuft', thread: 'Dry thread' };
  const TONES = { bright: 'Bright', rich: 'Rich', deep: 'Deep', pale: 'Pale' }, MODES = { mix: 'As rolled', two: 'Two: main + shade', three: 'Three: shade + main + light', multi: 'Three + a second hue' };
  const SECOND = 0.35;      // how many fruits have a second hue; the others have one

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w);
  // One hue: the main colour, its shade (the same colour darker) and its light. The hue comes from the stem by the same colour-wheel rules as the flowers.
  function colours(R, o) {
    const h = o.hue ?? FG.colours(Object.assign(k => R('fruit' + k), { in: (k, a, b) => R.in('fruit' + k, a, b) }), { stemHue: o.stemHue, rule: o.rule, fruit: true }).hue, tone = o.tone || pick(say('utone', { bright: 4.5, rich: 3, deep: 1.7, pale: 1 }), R('tone'));
    const best = q => { let b = 0, at = 0.7; for (let L = 0.5; L < 0.93; L += 0.02) { const c = LC.most(L, q); if (c > b) { b = c; at = L; } } return at; };
    const set = q => {
      const T = best(q), L = tone === 'bright' ? clamp(T, 0.62, 0.86) : tone === 'rich' ? clamp(T - 0.1, 0.56, 0.74) : tone === 'deep' ? R.in('tl', 0.4, 0.5) : R.in('tl', 0.84, 0.9), k = { bright: 0.97, rich: 0.85, deep: 0.8, pale: 0.5 }[tone];
      const away = ((q - 105 + 540) % 360) - 180, slide = Math.abs(away) < 60 ? (Math.sign(away) || -1) * 14 : 0, make = (L, s, q) => [L, Math.min(LC.most(L, q) * 0.98, s), q], C = LC.most(L, q) * k;
      const Ld = Math.max(0.2, Math.min(0.68, L - R.in('drop', 0.2, 0.27))), Ll = Math.min(0.965, L + (tone === 'deep' ? 0.2 : 0.13));
      return { main: make(L, C, q), dark: make(Ld, C * 0.98, q + slide), light: make(Ll, C * 0.72, q - slide * 0.8) };
    };
    const a = set(h), h2 = h + (R('h2s') < 0.5 ? -1 : 1) * (R('h2') < 0.7 ? R.in('h2a', 45, 80) : R.in('h2a', 110, 180)), b = set(h2); return { hue: h, tone, second: R('second') * 997 % 1 < SECOND, ...a, main2: b.main, dark2: b.dark, light2: b.light };
  }
  // ripe 0..1: from a pale unripe green to the fruit's own colour, straight across (no rainbow in between). green: the stem's [dark, light] as hex
  function inks(c, mode, green, ripe = 1) {      // mode 'mix': what the fruit rolled
    if (mode === 'mix') mode = c.second ? 'multi' : 'three';
    const ink = FruitRender.ink, rad = Math.PI / 180, from = { main: [0.8, 0.09, 128], dark: [0.6, 0.08, 135], light: [0.9, 0.07, 120] };
    const get = k => { const [L, C, h] = c[k], [l, q, g] = from[k.replace('2', '')]; if (ripe >= 1) return ink(LC.hex(L, C, h)); const a = mix(q * Math.cos(g * rad), C * Math.cos(h * rad), ripe), b = mix(q * Math.sin(g * rad), C * Math.sin(h * rad), ripe); return ink(LC.hex(mix(l, L, ripe), Math.hypot(a, b), Math.atan2(b, a) / rad)); };
    const I = { main: get('main'), dark: get('dark'), green: green.map(ink) }; if (mode !== 'two') I.light = get('light'); if (mode === 'multi') { I.main2 = get('main2'); I.dark2 = get('dark2'); I.light2 = get('light2'); } return I;
  }

  // the nudge: weights times the multipliers of one part (form, skin, star, open, cap, end, hold); no bias, no change
  const nudge = (w, bias, part) => { const b = bias && bias[part]; return b ? Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x * (b[k] ?? 1)])) : w; };
  const forms = bias => say('ulook', nudge(Object.fromEntries(Object.entries(FORMS).map(([k, x]) => [k, x[1]])), bias, 'form')), odds = bias => { const w = forms(bias), t = Object.values(w).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x / t])); };

  // o.bias, o.parts (the flower's number of petals): from FruitHabitat. The rest fixes a choice by hand.
  function roll(seed, o = {}) {
    const N = (w, part) => nudge(w, o.bias, part), R = FG.keyed(seed * 7 + 3), form = o.form || pick(forms(o.bias), R('form')), strong = FORMS[form][2], on = R.in;
    const b = { shape: 'drop', p: 0.5, q: 0.5, L: 2, W: 1, bend: (R('bd') - 0.5) * 0.3, lop: (R('lp') - 0.5) * 0.16, dent: 0 }, f = { seed, form, body: b, n: 0, vary: on('va', 0.7, 1.2) };
    const F = {
      round: () => { b.L = on('L', 1.75, 2.1); b.p = on('p', 0.44, 0.56); b.q = on('q', 0.44, 0.62); b.dent = R('de') < 0.6 ? on('de2', 0.15, 0.4) : 0; },
      flat: () => { b.L = on('L', 1.15, 1.5); b.W = 1.12; b.p = on('p', 0.36, 0.5); b.q = on('q', 0.36, 0.5); b.dent = on('de2', 0.2, 0.45); },
      egg: () => { b.L = on('L', 2.2, 2.7); b.W = on('W', 0.8, 0.95); b.p = on('p', 0.42, 0.7); b.q = on('q', 0.42, 0.7); },
      heart: () => { b.L = on('L', 1.9, 2.5); b.p = on('p', 0.32, 0.45); b.q = on('q', 0.75, 1.05); b.dent = R('de') < 0.7 ? on('de2', 0.15, 0.45) : 0; },
      pear: () => { b.L = on('L', 2.3, 3); b.p = on('p', 0.95, 1.7); b.q = on('q', 0.42, 0.55); b.bend *= 1.8; },
      long: () => { b.shape = 'long'; b.L = on('L', 2.9, 4); b.W = on('W', 0.42, 0.62); b.n = on('n', 2.4, 3.6); b.thin = on('th', 0.65, 1.1); b.bend = (R('bd') - 0.5) * 2.2; },
      spindle: () => { b.L = on('L', 2.7, 3.4); b.W = on('W', 0.66, 0.86); b.p = on('p', 0.7, 1); b.q = on('q', 0.8, 1.15); b.bend *= 1.8; },
      gourd: () => { b.shape = 'gourd'; b.L = on('L', 2.6, 3.3); b.W = on('W', 0.88, 1); b.at = on('at', 0.36, 0.5); b.top = on('to', 0.4, 0.68); b.waist = on('wa', 0.5, 0.8); b.bend = (R('bd') - 0.5) * 1; },
      horn: () => { b.shape = 'horn'; b.L = on('L', 2.8, 4); b.W = on('W', 0.45, 0.7); b.q = on('q', 0.7, 1.05); b.bend = (R('bd') < 0.5 ? -1 : 1) * on('bd2', 0.4, 2.6); },
      lumpy: () => { b.L = 2; f.n = Math.round(on('n', 2, 5.4)); },
      cluster: () => { b.L = on('L', 1.7, 2.7); b.W = on('W', 0.8, 1); b.p = on('p', 0.35, 0.55); b.q = on('q', 0.4, 0.8); f.bit = on('bit', 0.2, 0.42); },
      pod: () => { b.shape = 'pod'; b.L = on('L', 3.2, 4.6); b.W = on('W', 0.36, 0.52); b.k = Math.round(on('k', 3, 7)); b.flat = 0.6; b.bend = (R('bd') - 0.5) * 2.4; },
      beads: () => { b.shape = 'beads'; b.k = Math.round(on('k', 3, 6)); b.W = on('W', 0.42, 0.62); b.L = b.k * b.W * on('bl', 1.5, 1.9); b.taper = on('ta', 0.6, 1.05); b.pinch = on('pi', 0.2, 0.55); b.bend = (R('bd') - 0.5) * 1.8; },
      coil: () => { b.shape = 'horn'; b.q = on('q', 0.35, 0.8); b.L = on('L', 6, 8); b.turn = (R('bd') < 0.5 ? -1 : 1) * on('tu', 6.5, 9.5); f.tight = on('ti', 1.15, 1.5); b.W = on('W', 0.9, 1.15); },
      hand: () => { b.L = on('L', 2, 3); f.n = Math.round(on('n', 3, 7)); f.spread = on('sp', 0.6, 2.1); f.curl = on('cu', -0.6, 1.6); },
      winged: () => { b.L = on('L', 2.1, 3); f.n = +pick({ 1: 1, 2: 2.4, 3: 1.4, 4: 0.8 }, R('n')); f.spread = on('sp', 1.4, 3.2); f.curl = on('cu', -0.7, 0.7); },
      head: () => { b.shape = 'head'; b.L = on('L', 1.6, 2.4); b.foot = on('fo', 0.12, 0.4); b.p = on('p', 0.8, 2); b.dent = 0; f.n = Math.round(on('n', 6, 16)); },
      ring: () => { b.L = on('L', 1.8, 2.5); f.bit = on('bit', 0.26, 0.42); },
      stack: () => { b.shape = 'beads'; b.k = Math.round(on('k', 3, 6)); b.W = on('W', 0.8, 1); b.L = b.k * on('bl', 0.52, 0.75); b.lens = 0.85; b.taper = on('ta', 0.3, 0.9); b.pinch = on('pi', 0.25, 0.5); b.bend = (R('bd') - 0.5) * 0.9; },
      cage: () => { b.L = on('L', 2.1, 2.7); b.p = on('p', 0.45, 0.65); b.q = on('q', 0.55, 1); f.n = Math.round(on('n', 6, 10)); f.bit = on('bit', 0.36, 0.55); },
    }; F[form]();
    // One standout thing per fruit: a strong form, its skin, an opening or what sits on its ends. The rest stays plain or mild.
    const bare = ['lumpy', 'cluster', 'winged', 'cage'].includes(form), whole = !strong, star = f.star = strong ? 'form' : o.skin && o.skin !== 'smooth' ? 'skin' : o.open && o.open !== 'none' ? 'open' : pick(say('ustar', N({ skin: 5, open: 1.8, ends: 1, none: 0.8 }, 'star')), R('star'));
    const mild = { smooth: 5, pores: 1, ribs: 1.4, wrinkles: 0.7, rings: ['pod', 'coil', 'ring', 'hand'].includes(form) ? 1.4 : 0 };
    f.skin = bare ? 'smooth' : o.skin || pick(say('uskin', N(star === 'skin' ? { pores: 0.7, bumps: 1.4, cobble: 1.4, scales: 1.6, net: 1.2, cracks: 0.7, maze: 1, ribs: 1.5, ridges: 1, rings: 1, wrinkles: 0.9, thorns: 1.1, horns: 0.8, hairs: 0.9, fuzz: 0.6 } : mild, 'skin')), R('skin'));
    f.fine = on('fi', 0.75, 1.35); f.depth = on('dp', 0.6, 1.2); f.ribs = Math.round(on('ri', 7, 15)); f.few = Math.round(on('fw', 3.6, 6.4)); f.turn = R('tn') * 6.28; f.long = on('lo', 0.7, 1.3);
    const ok = whole && form !== 'horn', kind = !ok ? 'none' : o.open || (star === 'open' ? pick(say('uopen', N({ seam: 2, husk: 1.3, windows: 1 }, 'open')), R('op')) : 'none');
    f.openKind = kind; f.open = kind === 'none' ? null : { kind, side: (R('os') - 0.5) * 0.7, wide: on('ow', 0.3, 0.62), t0: kind === 'husk' ? on('o0', 0.42, 0.55) : on('o0', 0.1, 0.22), t1: on('o1', 0.82, 0.96), n: Math.round(on('on', 3, 6) * (b.L > 2.6 ? 1.3 : 1)), teeth: on('ot', 0.16, 0.32), k: Math.round(on('ok', 2, 4)), gap: on('og', 0.6, 0.85), r: on('or', 0.17, 0.25) };
    f.cap = o.cap || pick(say('ucap', N(['ring', 'winged', 'cage', 'head'].includes(form) ? { none: 1 } : { none: 3, star: star === 'ends' ? 4 : 1.8, cup: whole && b.p < 0.75 ? (star === 'ends' ? 2 : 0.4) : 0 }, 'cap')), R('cap')); if (f.cap === 'cup') { b.dent = 0; f.capAt = on('ca', 0.18, 0.36); }
    f.capN = Math.round(on('cn', 3, 6)); f.capL = on('cl', 0.55, 1); f.capW = on('cw', 0.09, 0.17); f.capCurl = on('cc', -0.9, 0.8);
    f.end = !whole ? 'none' : o.end || pick(say('uend', N({ none: star === 'ends' ? 1 : 7, crown: star === 'ends' ? 2 : 0.8, tuft: star === 'ends' ? 1.4 : 0.2, thread: 1 }, 'end')), R('end')); f.endN = Math.round(on('en', 3, 5));
    f.shade = o.shade || pick({ side: 3, round: 1.4, shiny: ['smooth', 'ribs'].includes(f.skin) ? 2.4 : 0.3, matte: 1, dusk: 1 }, R('sh'));
    f.hold = form === 'head' ? 'up' : R('hold') < (['horn', 'spindle', 'cluster'].includes(form) ? 0.25 : 0.06) * (o.bias?.hold?.up ?? 1) ? 'up' : 'down'; f.rest = f.hold === 'up' ? -Math.PI / 2 : Math.PI / 2;
    f.stalk = { len: on('sl', 0.3, 0.9), w: on('sw', 0.07, 0.13), turn: (R('st') - 0.5) * 0.9 };
    f.blush = { kind: o.blush || pick(form === 'cluster' ? { parts: 2, end: 1 } : { end: 1.5, top: 1.3, sun: 1.2, relief: ['smooth', 'ribs', 'ridges', 'wrinkles', 'cracks', 'pores', 'fuzz'].includes(f.skin) ? 0 : 2.5 }, R('bl')), at: on('ba', 0.35, 0.65) };
    // the flower's number comes back: five petals, five sepals, five or ten ribs. Where no multiple of it fits, the fruit keeps its own.
    if (o.parts) { const like = (v, lo, hi) => { let best = 0; for (let k = o.parts; k <= hi; k += o.parts) if (k >= lo && (!best || Math.abs(k - v) < Math.abs(best - v))) best = k; return best || v; }; f.ribs = like(f.ribs, 5, 16); f.capN = like(f.capN, 3, 7); f.endN = like(f.endN, 3, 7); const r = { hand: [3, 7], winged: [3, 4], cage: [5, 11], head: [5, 18], lumpy: [3, 5] }[form]; if (r) f.n = like(f.n, ...r); f.parts = o.parts; }
    f.c = colours(R, o); return f;
  }
  const describe = f => [FORMS[f.form][0], f.skin === 'smooth' ? '' : FruitRender.SKINS[f.skin], f.openKind === 'none' ? '' : OPENS[f.openKind], f.cap === 'none' ? '' : CAPS[f.cap], f.end === 'none' ? '' : ENDS[f.end], f.hold === 'up' ? 'held up' : '', f.c.second ? 'second hue ' + { end: 'toward the end', top: 'toward the stalk', sun: 'on one side', relief: 'on the texture', parts: 'on some berries' }[f.blush.kind] : ''].filter(Boolean).join(', ').toLowerCase();
  return { FORMS: Object.fromEntries(Object.entries(FORMS).map(([k, x]) => [k, x[0]])), OPENS, CAPS, ENDS, TONES, MODES, roll, odds, inks, describe };
})();
if (typeof module !== 'undefined') module.exports = FruitGen;
