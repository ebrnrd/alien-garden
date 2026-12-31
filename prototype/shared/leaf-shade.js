// Leaf shading: how a leaf bends in space, shown only by dithering. One form per plant; the light comes from the top left
// of the screen, so the same form looks different on leaves that point different ways.
// light() gives, for every point of a leaf, 0 (shadow) .. 1 (light). bake() turns a built leaf into one ready to draw.
'use strict';
const LeafShade = (() => {
  const LR = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js'), Deco = typeof LeafDeco !== 'undefined' ? LeafDeco : require('./leaf-deco.js');
  const { hash } = LR, { noise, cell, V } = Deco, PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, fr = x => x - Math.floor(x);
  // form: [name, for fleshy leaves?, what it becomes on a small leaf]
  const FORMS = {
    flat: ['Flat', false, 'flat'], valley: ['Dark crease', false, 'valley'], crease: ['Light crease', false, 'crease'], fold: ['Folded', false, 'fold'], base: ['Fading', false, 'base'],
    cup: ['Cupped', false, 'cup'], wavy: ['Wavy', false, 'fold'], twist: ['Twisted', false, 'twist'], roll: ['Rolled edges', false, 'valley'], pleat: ['Pleated', false, 'crease'],
    quilt: ['Puffy between veins', false, 'valley'], blister: ['Blistered', false, 'valley'], crumple: ['Crumpled', false, 'cup'],
    bulge: ['Round', true, 'bulge'], side: ['Lit from the side', true, 'bulge'], ridge: ['Ridged', true, 'bulge'], groove: ['Grooved', true, 'bulge'], segments: ['Segmented', true, 'bulge'], glow: ['Glowing tip', true, 'bulge'],
  };
  const NAMES = Object.fromEntries(Object.entries(FORMS).map(([k, x]) => [k, x[0]])), BUSY = { wavy: 1, pleat: 1, quilt: 1, blister: 1, crumple: 1 };
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w);
  function roll(R, g, opts = {}) {
    const b = g.b, radial = b.kind === 'radial', full = radial && b.spread >= PI - 0.01, narrow = !radial && !(b.asp > 0.16), pattern = g.d.pat !== 'none' && g.d.pat !== 'painted', print = g.d.pat === 'half' || g.d.pat === 'sym', veined = !['none', 'midrib'].includes(g.v.lay);
    let w;
    if (g.flesh) w = { bulge: 5, side: 2.2, ridge: 1.3, groove: 1.1, segments: 1, glow: 1.2 };
    else {
      w = { flat: print ? 0 : pattern || veined ? 1.2 : 0.4, valley: 2, crease: 1.6, fold: full ? 0.3 : 2.2, base: 1.3, cup: 1.6, wavy: 1.6, twist: radial && !full ? 0 : 1.1, roll: 1.2, pleat: 1.2, quilt: veined && g.v.style !== 'dotted' ? 2 : 0, blister: 1, crumple: 0.9 };
      if (b.out === 'needle') w = { flat: 2, crease: 1, twist: 1.5, base: 1 };
      else if (narrow) Object.assign(w, { twist: 2.6, fold: 2.6, cup: 0.6, blister: 0.3, crumple: 0.3 });
      if (radial) Object.assign(w, { pleat: 2.2, cup: 2.4 }); if (b.cut > 0.5) Object.assign(w, { cup: 0.7, crumple: 0.3, roll: 0.5 });
      if (b.holes === 'lace' || b.holes === 'scatter') Object.assign(w, { roll: 0, blister: 0, crumple: 0, pleat: 0.4 });
      if (pattern) for (const k in BUSY) w[k] = (w[k] || 0) * 0.12;       // a pattern is already the star
      else if (veined) for (const k of ['pleat', 'blister', 'crumple']) w[k] = (w[k] || 0) * 0.3;
    }
    let form = opts.shade || pick(say('bend', w), R('sfor')); if (form === 'quilt' && g.v.lay === 'none') form = 'valley';
    return { form, k: R.in('sk', 0.5, 0.95), n: R('sn'), a: R('sa'), flip: R('sfl') < 0.4, ground: R('sgro') < 0.5 ? 'dark' : 'light', seed: g.seed };
  }

  function light(geo, s, angle = 0) {
    const { w, h, back, H, id, t: T, u: U, v: VV, hw: HW, e: E, d: Dm, blades, STALK } = geo, SS = 2, out = new Float32Array(w * h).fill(-1), k = s.k;
    const own = blades.map(b => {
      const L = b.L, r = i => hash(i, 17, b.own), a = angle + b.a; let form = L < 13 && !FORMS[s.form][1] ? 'flat' : L < 28 || b.D < 3.5 ? FORMS[s.form][2] : s.form;
      const radial = b.about.kind === 'radial';
      return { form, L, radial, full: radial && b.about.S > 3, S: b.about.S || 1, lu: -0.6 * Math.cos(a) - 0.8 * Math.sin(a), lv: 0.6 * Math.sin(a) - 0.8 * Math.cos(a), r1: r(1), r2: r(2), r3: r(3), sg: r(4) < 0.5 ? -1 : 1, seed: b.own % 9973, D: Math.max(b.D, 1),
        n: Math.max(2, Math.round(mix(2, 6, s.n) + (r(5) - 0.5) * 1.6)) };
    });
    const far = s.form === 'quilt' && geo.vd ? geo.far() : null;
    for (let o = 0, j = 0; j < h; j++) for (let i = 0; i < w; i++, o++) {
      const q = id[o]; if (!q || q === STALK) continue; const z = own[q - 1]; if (z.form === 'flat') continue;
      const b = blades[q - 1], L = z.L, bx = (i + 0.5) / SS - back - b.x, by = (j + 0.5) / SS - H / 2 - b.y, x = bx * b.c + by * b.s, y = -bx * b.s + by * b.c, t = T[o], e = E[o], v = VV[o], c = clamp(v / Math.max(1, HW[o]), -1, 1), dn = clamp(Dm[o] / z.D), F = z.form;
      const tilt = (nu, nv) => clamp(0.5 + 0.62 * (nu * z.lu + nv * z.lv)); let l = 0.5;
      const an = z.radial ? Math.atan2(y, x) : 0, ang = an + (z.radial ? 0.16 * Math.sin(2 * an + z.r1 * 6) + 0.11 * Math.sin(3 * an + z.r2 * 6) + 0.05 * Math.sin(7 * an + z.r3 * 6) : 0);      // uneven spacing around a round leaf
      if (F === 'valley') l = Math.pow(e, mix(0.8, 1.6, s.a)) * (0.6 + 0.4 * Math.min(1, t * 2.2));
      else if (F === 'crease') l = Math.pow(1 - e, mix(1, 1.9, s.a)) * (1 - t * 0.3);
      else if (F === 'fold') l = clamp(0.5 + 0.5 * (v < 0 ? -1 : 1) * clamp(z.lv * 1.6, -1, 1) * mix(0.65, 1, z.r1)) * (0.45 + 0.55 * e);
      else if (F === 'base') { const f = t + (z.r1 - 0.5) * 0.25; l = clamp((s.flip ? 1 - f : f) * 1.3 - 0.12); }
      else if (F === 'cup') { const cx = z.full ? 0 : L * mix(0.42, 0.62, z.r1), R = z.full ? L : L * 0.6, dir = s.flip ? 1 : -1; const nu = z.radial ? (x - cx) / R : (t - 0.5) * 1.7, nv = z.radial ? y / R : c; l = tilt(nu * dir * 1.15, nv * dir * 1.15); }
      else if (F === 'wavy') { const m = z.radial ? Math.round(z.n * z.S / PI) + 2 : z.n, a = z.radial ? (z.full ? ang / PI / 2 : ang / z.S / 2) : t + (noise(t * 3 + z.r1 * 90, c + 5, z.seed) - 0.5) * 0.16; l = 0.5 + 0.5 * Math.sin(2 * PI * (a * m + z.r1 + (!z.radial && c < 0 ? 0.35 + 0.3 * s.a : 0))) * Math.min(1, (z.radial ? t : Math.abs(c)) * 1.35); }
      else if (F === 'twist') { const p = z.radial ? ang * (z.n + 1) + 2.8 * t * z.sg : 2 * PI * t * mix(0.7, 2, s.n) + z.r1 * 1.6 + c * 1.1 * z.sg; l = clamp(0.5 + 0.8 * Math.sin(p)); }
      else if (F === 'roll') {
        const W = clamp(z.D * mix(0.3, 0.5, s.a), 2.5, 12) * (0.8 + 0.4 * noise(x / L * 5 + z.r1 * 90, y / L * 5, z.seed)), d = Dm[o], open = s.flip && !z.full && v * z.sg < 0;
        if (open) l = 0.8; else if (d < W) l = Math.pow(Math.sin(PI * clamp(1 - d / W * 0.98)), 0.7); else l = 0.8 * clamp((d - W) / Math.max(2, (z.D - W) * 0.75));
      } else if (F === 'pleat') {
        let f; if (z.radial) f = ang / z.S * (2 + z.n * 1.4) * (z.full ? 1 : 0.7); else if (s.flip) f = c * (1.4 + z.n * 0.45) + 0.5; else f = t * (3 + z.n * 1.4) - Math.abs(v) / L * mix(2, 7, s.a) + z.r1 * 0.3;
        f = fr(f + (z.full ? 0 : z.r2)); l = f < 0.85 ? f / 0.85 : (1 - f) / 0.15;
      } else if (F === 'quilt') { const g = far ? far[o] : 1e6; l = g < 1e5 ? Math.pow(clamp(Math.max(0, g) / clamp(L * 0.06, 3, 9)), 0.8) * (1 - e * e * 0.4) : Math.pow(e, 1.2); }
      else if (F === 'blister') { const p = clamp(L * mix(0.08, 0.17, s.n), 7, 24); cell(x / p + z.r1 * 90 + 50, y / p + 50, z.seed, 0.8); l = tilt(V.x * 1.9, V.y * 1.9) * clamp((V.b - V.a) * 3 + 0.1); }
      else if (F === 'crumple') { const p = Math.max(9, L * mix(0.16, 0.34, s.n)); cell(x / p + z.r1 * 90 + 50, y / p + 50, z.seed, 1); const a = hash(V.i, V.j, z.seed) * 2 * PI, B = hash(V.i, V.j, z.seed + 1); l = clamp(tilt(Math.cos(a), Math.sin(a)) + (V.x * Math.cos(a) + V.y * Math.sin(a)) * mix(0.3, 0.8, B)); }
      else {      // fleshy: light body, dark toward the rim
        const B = 1 - Math.pow(clamp((1 - dn - (0.85 - k * 0.75)) / (0.17 + k * 0.75)), 1.35), long = (2 * t - 1) * Math.abs(2 * t - 1);
        if (F === 'bulge') l = B;
        else if (F === 'side') l = clamp(tilt(long * 1.3, c * 1.45) * 1.15) * (0.35 + 0.65 * B);
        else if (F === 'ridge') { const r = c - (s.a - 0.5) * 0.7 - 0.12 * Math.sin(t * 5 + z.r1 * 6), lit = r * z.lv > 0; l = (lit ? 1 - 0.35 * Math.abs(r) : 0.42 - 0.3 * Math.abs(r)) * (0.4 + 0.6 * clamp(B * 1.3)); }
        else if (F === 'groove') l = B * clamp(Math.abs(c + 0.1 * Math.sin(t * 4 + z.r1 * 6)) * mix(2.2, 4, s.a) + 1.2 * clamp(t * 6 - 5));
        else if (F === 'segments') { const f = fr((Math.pow(t, 0.9) + (noise(t * 3.5 + z.r2 * 90, 3, z.seed) - 0.5) * 0.3) * (z.n + 0.5) + (0.14 * c * c + 0.12 * c) * z.sg + z.r1 * 0.3 + (noise(c * 2 + 9, t * 5, z.seed) - 0.5) * 0.12); l = Math.min(B, Math.pow(Math.sin(PI * f), 0.6) * 1.15); }
        else if (F === 'glow') { const f = clamp((t - mix(0.12, 0.4, s.a)) / 0.36 + (z.r1 - 0.5) * 0.2); l = B * mix(0.12, 1, f * f * (3 - 2 * f)); }
      }
      out[o] = clamp(l);
    }
    return out;
  }
  // angle: which way the leaf points at rest, so the light falls right
  const bake = (geo, angle = 0, s = geo.g.s) => geo.float ? Floats.bake(geo) : LR.bake({ geo, ground: s.ground, k: s.k, fleshy: geo.g.flesh, light: s.form === 'flat' ? null : light(geo, s, angle) });
  const describe = s => FORMS[s.form][0].toLowerCase() + ' shading, ' + s.ground + ' leaf';
  return { FORMS, NAMES, BUSY, roll, light, bake, describe };
})();
if (typeof module !== 'undefined') module.exports = LeafShade;
