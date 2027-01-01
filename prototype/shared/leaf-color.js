// Leaf colours: every plant gets one dark and one light colour, always chosen together as a pair.
// Works in OKLCH, a way of writing colours where equal steps look equal: L brightness 0..1, C strength, h hue in degrees.
'use strict';
const LeafColor = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, rad = Math.PI / 180, turn = h => ((h % 360) + 360) % 360, off = (a, b) => ((b - a + 540) % 360) - 180;   // shortest way from hue a to hue b
  const GAP = 0.29, RATIO = 2.6;       // least difference in brightness, and least contrast, between the two
  // how the two colours relate
  const PAIRS = { drift: 'Neighbours', same: 'Same hue', ink: 'Near-black', pale: 'Near-white', clash: 'Opposites' };
  // how strong the colours are: [name, from, to, weight]. Mostly calm, because flowers and fruit are the plant's main colour.
  const STRENGTH = { calm: ['Calm', 0.03, 0.08, 6.4], medium: ['Medium', 0.08, 0.125, 2.6], vivid: ['Vivid', 0.16, 0.4, 1] };
  const PAIR_W = { drift: 4.2, same: 1.6, ink: 1.5, pale: 1.1, clash: 1.3 };
  // where hues tend to fall: middle, half width, weight. Green leads, nothing is ruled out.
  const HUES = [['green', 143, 16, 3], ['lime', 122, 9, 1], ['teal', 180, 17, 1.2], ['blue', 250, 22, 1.1], ['violet', 295, 15, 1.1], ['pink', 345, 17, 1.1], ['red', 25, 11, 1.1], ['orange', 52, 11, 0.9], ['yellow', 90, 12, 0.6]];
  const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  function linear(L, C, h) { const a = C * Math.cos(h * rad), b = C * Math.sin(h * rad), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; }
  const fits = (L, C, h) => linear(L, C, h).every(x => x > -0.0005 && x < 1.0005);
  function most(L, h) { let a = 0, b = 0.4; for (let i = 0; i < 14; i++) { const c = (a + b) / 2; if (fits(L, c, h)) a = c; else b = c; } return a; }      // strongest colour a screen can show here
  const PEAK = []; for (let h = 0; h < 360; h += 6) { let best = 0, at = 0.6; for (let L = 0.3; L < 0.98; L += 0.02) { const c = most(L, h); if (c > best) { best = c; at = L; } } PEAK.push(at); }
  const peak = h => PEAK[Math.round(turn(h) / 6) % 60];        // the brightness at which a hue is most vivid: yellow high, blue low
  const hex = (L, C, h) => '#' + linear(L, C, h).map(x => Math.round(255 * clamp(x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
  const lum = (L, C, h) => { const c = linear(L, C, h).map(x => clamp(x)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = p => (lum(...p.L) + 0.05) / (lum(...p.D) + 0.05);

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w);
  // the family of a leaf's hue, and any hue at all now and then, but none the user never wants
  const hues = Object.fromEntries(HUES.map(x => [x[0], x[3]])), nearest = h => HUES.reduce((a, b) => Math.abs(off(a[1], h)) <= Math.abs(off(b[1], h)) ? a : b)[0];
  const wild = (R, free) => R('cany') < 0.07 && (free || typeof PlantGen === 'undefined' || PlantGen.liked('chue', nearest(R('cany2') * 360)) > 0);
  // opts.stem: colours of a stem, which the user's say on leaves leaves alone
  function roll(R, opts = {}) {
    const say_ = opts.stem ? (_, w) => w : say, kind = opts.pair || pick(say_('cpair', PAIR_W), R('cpair')), fam = opts.hue || pick(say_('chue', hues), R('chue')), F = HUES.find(x => x[0] === fam);
    const h = opts.at != null ? opts.at : !opts.hue && wild(R, opts.stem) ? R('cany2') * 360 : F[1] + (R('ch1') + R('ch2') - 1) * F[2];      // the plant's main hue. opts.at: exactly this one
    const sgn = R('csg') < 0.5 ? -1 : 1, str = opts.strength || pick(say_('cstrength', Object.fromEntries(Object.entries(STRENGTH).map(([k, x]) => [k, x[3]]))), R('cviv')), S = STRENGTH[str], cap = R.in('cv2', S[1], S[2]);
    let hd = h, hl = h, Ld, Ll, kd = 1, kl = R.in('cv3', 0.85, 1.25);       // hues, brightness, and each colour's share of the strength
    const lightOf = q => clamp(Math.max(peak(q), 0.76) + R.in('cll', -0.04, 0.07), 0.74, 0.94), darkOf = q => clamp(Math.min(peak(q), 0.56) * R.in('cld', 0.72, 1.02), 0.3, 0.58);
    if (kind === 'drift') {      // the light one slides along the colour wheel, mostly toward yellow, as light does on real leaves
      const y = off(h, 105), way = R('cway') < 0.75 ? Math.sign(y) || 1 : -Math.sign(y) || 1, d = R.in('cdr', 22, 70); hd = Math.abs(y) < 25 ? h + sgn * d * 0.8 : h; hl = Math.abs(y) < 25 ? h : h + way * Math.min(d, R('cway') < 0.75 ? Math.max(18, Math.abs(y) + 8) : 60); Ld = darkOf(hd); Ll = lightOf(hl);
    } else if (kind === 'same') { hl = h + R.in('cdr', -10, 10); Ld = darkOf(hd); Ll = lightOf(hl); }
    else if (kind === 'ink') { hd = h + sgn * R.in('cdr', 0, 80); Ld = R.in('cld', 0.17, 0.27); kd = R.in('csd', 0.3, 0.7); Ll = clamp(peak(hl) + R.in('cll', -0.04, 0.08), 0.6, 0.93); }
    else if (kind === 'pale') { hl = h + sgn * R.in('cdr', 0, 110); Ld = clamp(peak(hd) * R.in('cld', 0.8, 1), 0.38, 0.6); Ll = R.in('cll', 0.88, 0.935); }
    else { hl = h + sgn * R.in('cdr', 95, 180); Ld = darkOf(hd); Ll = lightOf(hl); }
    // a pair that is too close is pushed apart, a little on each side
    const make = () => { const p = { D: [Ld, Math.min(most(Ld, hd) * 0.98, cap * kd), hd], L: [Ll, Math.min(most(Ll, hl) * 0.98, cap * kl), hl] }; if (kind === 'pale') p.L[1] = Math.min(p.L[1], R.in('csl', 0.025, 0.06)); return p; };
    let p = make(); for (let i = 0; i < 30 && (Ll - Ld < GAP || contrast(p) < RATIO); i++) { Ld = Math.max(0.16, Ld - 0.012); Ll = Math.min(0.945, Ll + 0.008); p = make(); }
    return { kind, strength: str, dark: hex(...p.D), light: hex(...p.L), D: p.D, L: p.L };
  }

  // On mainly light leaves and stems a near-black second colour makes the details look cluttered (user), so it is at most SOFT darker there.
  // A darker one is lifted and takes on some colour so that it doesn't turn grey, unless the pair is grey
  const SOFT = 0.4;
  function soften(c, most_ = SOFT) {
    const [Ld, Cd, h] = c.D, L = c.L[0] - most_; if (Ld >= L) return c;
    const up = Math.min(1, (L - Ld) / 0.25), C = c.L[1] < 0.02 ? Cd : Math.min(Cd + (Math.max(Cd, 0.055) - Cd) * up, most(L, h) * 0.95), D = [L, C, h]; return { ...c, D, dark: hex(...D) };
  }

  // for recipes: the families of hues { middle, half width, weight }, the family a hue is in, and the one roll() picks for a plant
  const FAMILIES = Object.fromEntries(HUES.map(([k, at, wide, w]) => [k, { at, wide, w }])), family = nearest;
  const rolled = R => wild(R) ? family(R('cany2') * 360) : pick(say('chue', hues), R('chue')), WEIGHTS = { pair: PAIR_W, strength: Object.fromEntries(Object.entries(STRENGTH).map(([k, x]) => [k, x[3]])) };

  const WORDS = [[12, 'crimson', 'pink'], [38, 'red', 'coral'], [66, 'brown', 'orange'], [82, 'umber', 'amber'], [104, 'olive', 'yellow'], [130, 'moss', 'lime'], [158, 'green', 'light green'], [185, 'sea green', 'mint'], [215, 'teal', 'aqua'], [250, 'deep blue', 'sky'], [280, 'blue', 'light blue'], [312, 'violet', 'lilac'], [340, 'purple', 'orchid'], [361, 'magenta', 'pink']];
  function word([L, C, h], light) { h = turn(h); if (light && C < 0.065 && L > 0.86) return 'pale ' + WORDS.find(w => h < w[0])[2].replace('light ', ''); if (!light && L < 0.29 && C < 0.09) return C < 0.02 ? 'black' : WORDS.find(w => h < w[0])[1].replace('deep ', '') + '-black'; if (C < 0.02) return light ? 'pale grey' : 'grey'; return (C < 0.045 ? 'dusty ' : '') + WORDS.find(w => h < w[0])[light ? 2 : 1]; }
  const describe = c => word(c.D, false) + ' and ' + word(c.L, true);
  return { PAIRS, STRENGTH: Object.fromEntries(Object.entries(STRENGTH).map(([k, x]) => [k, x[0]])), HUES: Object.fromEntries(HUES.map(x => [x[0], x[0][0].toUpperCase() + x[0].slice(1)])), roll, soften, contrast, describe, hex, most, GAP, RATIO, FAMILIES, WEIGHTS, family, rolled };
})();
if (typeof module !== 'undefined') module.exports = LeafColor;
