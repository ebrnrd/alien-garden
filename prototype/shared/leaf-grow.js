// Leaf growth: from a closed bud to an open leaf. Each plant has one way of unfolding; a young leaf is its own grown leaf, folded.
//   ways / roll:  the ways of unfolding, and which one a plant gets (from the shape of its leaves)
//   stage(x):     what a leaf is like at moment x of its life (0 bud .. 1 grown): size, how open, how settled, how firm, how young
//   fold(map, way, k): the prepared leaf, k of the way open, as another map that LeafRender can draw. At k = 1 it is the leaf itself.
//   early(...):   the small, simple first leaves of a young plant; they wither before it is grown
// Classic script; needs leaf-render.js and leaf-shape.js.
'use strict';
const LeafGrow = (() => {
  const { SS, LEVELS, RIM } = LeafRender, PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const WAYS = { book: 'opens like a book', scroll: 'unrolls from its edges', curl: 'uncurls like a fern', fan: 'opens like a fan', swell: 'swells from a bead', slide: 'slides out from its base' };
  const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  // What real leaves of that shape do is likeliest, but any flat leaf can surprise.
  function odds(g, basal) {
    const b = g.b, narrow = b.kind === 'long' && !(b.asp > 0.16);
    if (g.flesh) return { swell: 8, book: 1, slide: basal ? 1.5 : 0.3 };
    if (b.kind === 'radial' && g.str === 'single' || g.str === 'fan' || g.str === 'wheel') return { fan: 6, book: 1.5, curl: 1, scroll: 0.7 };
    if (g.str !== 'single') return { curl: 5, book: 3.5, fan: 1.2 };
    if (b.out === 'needle') return { slide: 5, swell: 1, curl: 1 };
    if (narrow) return { slide: basal ? 7 : 2, scroll: 2, curl: 2.2, book: 1.5 };
    return { book: 4, scroll: 4, curl: 1.4, fan: 0.4 };
  }
  // the way one leaf takes: a leaf of several leaflets can't roll up or slide out as one piece, and only fans if they all start at one point; else it opens like a book
  const fit = (way, g) => g.str !== 'single' && (way === 'scroll' || way === 'slide' || way === 'fan' && g.str !== 'fan' && g.str !== 'wheel') ? 'book' : way;
  const roll = (R, g, basal, fixed) => fixed || pick(odds(g, basal), R('unfold'));

  function stage(x, way) {
    if (x >= 1) return { size: 1, open: 1, settle: 1, firm: 1, young: 0 };
    const slide = way === 'slide';
    return { size: slide ? 1 : mix(0.04, 1, ease(x / 0.8)), open: slide ? ease(x / 0.85) : way === 'swell' ? ease(x / 0.9) : ease((x - 0.22) / 0.7), settle: ease((x - 0.35) / 0.65), firm: ease((x - 0.3) / 0.7), young: 1 - ease((x - 0.4) / 0.6) };
  }

  // how far the leaf reaches to each side of its middle line, in every column of its map
  function reachOf(map) {
    if (map.sides) return map.sides; const { m, w, h } = map, c = h / 2, lo = new Float32Array(w), hi = new Float32Array(w); let big = 1;
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) if (m[o]) { const v = j + 0.5 - c; if (v < lo[i]) lo[i] = v; if (v > hi[i]) hi[i] = v; }
    for (let i = 0; i < w; i++) big = Math.max(big, hi[i], -lo[i]);
    // the leaf's own middle line, evened out: a curved leaf leaves the straight one
    const raw = new Float32Array(w), mid = new Float32Array(w), sum = new Float64Array(w + 1), e = Math.max(2, Math.round(w / 24)); let last = 0;
    for (let i = 0; i < w; i++) { let a = 1e6, b = -1e6; for (let j = 0, o = i; j < h; j++, o += w) if (m[o]) { const v = j + 0.5 - c; if (v < a) a = v; if (v > b) b = v; } if (b >= a) last = (a + b) / 2; raw[i] = last; sum[i + 1] = sum[i] + last; }
    for (let i = 0; i < w; i++) { const a = Math.max(0, i - e), b = Math.min(w, i + e + 1); mid[i] = (sum[b] - sum[a]) / (b - a); } return (map.sides = { lo, hi, big, mid });
  }

  // every place of the map as a distance and an angle around the end of the stalk, and the widest angle the leaf reaches: worked out once, dropped when the leaf is open
  function polar(map, P) {
    if (map.polar) return map.polar; const { m, w, h } = map, r = new Float32Array(w * h), a = new Float32Array(w * h); let most = 0;
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { const x = i + 0.5 - P, y = j + 0.5 - h / 2; r[o] = Math.sqrt(x * x + y * y); a[o] = Math.atan2(y, x); if (m[o] && !(x < 0 && Math.abs(y) <= 3.5)) most = Math.max(most, Math.abs(a[o])); }
    return (map.polar = { r, a, most: Math.min(PI, most + 0.03) });
  }

  // for every empty place of the map, how far up or down the nearest leaf is (NONE: not in reach), so folding never squeezes a thin stalk away
  const NONE = 99;
  function beside(map) {
    if (map.near) return map.near; const { m, w, h } = map, near = new Int8Array(w * h);
    for (let i = 0; i < w; i++) { let d = NONE; for (let j = 0, o = i; j < h; j++, o += w) { d = m[o] ? 0 : Math.min(NONE, d + 1); near[o] = d === NONE ? NONE : -d; } d = NONE; for (let j = h - 1, o = j * w + i; j >= 0; j--, o -= w) { d = m[o] ? 0 : Math.min(NONE, d + 1); if (d < Math.abs(near[o])) near[o] = d; } }
    return (map.near = near);
  }

  // keep: a map made before for the same leaf, whose memory is used again
  function fold(map, way, k, up = -1, keep) {
    if (k >= 1 || map.float) return map;      // a float swells as a whole, it has nothing to unfold
    const { m, w, h } = map, { lo, hi, big, mid: line } = reachOf(map), cy = h / 2, S = (map.back + map.stalk) * SS, len = w - S, mid = 1 + Math.round(map.tone * LEVELS); let W = w, H = h, coil = null;
    if (way === 'curl') {      // the coil at the tip: as much of the leaf as is still rolled up, wound at an even spacing
      const from = S + len * clamp(k * 1.35 - 0.05), left = Math.max(0, w - from), th = clamp(len * 0.085, 3, 13), r0 = Math.sqrt(left * th / PI) + th * 0.5; coil = { from, left, th, r0 }; H = 2 * Math.ceil(Math.max(cy, r0 * 2 + th + 2)); W = w + Math.ceil(r0 + th) + 2;
    }
    const n = W * H, out = keep && keep.length === n ? keep.fill(0) : new Uint8Array(n), Cy = H / 2;
    const get = (u, v) => { const i = Math.floor(u), j = Math.floor(v + cy); if (i < 0 || j < 0 || i >= w || j >= h) return 0; const q = m[j * w + i]; return q >= RIM ? q - RIM : q; };
    const near = beside(map), least = 1.3;      // the least half width of anything that is folded, in places of the map
    const slim = (u, v, c) => { const q = get(u, v); if (q || c >= 1) return q; const i = Math.floor(u), j = Math.floor(v + cy); if (i < 0 || j < 0 || i >= w || j >= h) return 0; const d = near[j * w + i]; return d !== NONE && Math.abs(d) <= least * (1 - c) / c ? get(u, v + d) : 0; };
    const tone = (q, d) => q ? 1 + clamp(Math.round(q - 1 + d * LEVELS), 0, LEVELS) : 0, thin = 1.5;      // the middle rib keeps its thickness
    const squeeze = (v, c) => { const a = Math.abs(v); return a <= thin ? v : Math.sign(v) * ((a - thin) / c + thin); };

    if (way === 'book') {      // two halves, folded along the rib; one opens a little ahead of the other
      const c0 = mix(0.12, 1, ease(k * 1.25)), c1 = mix(0.12, 1, ease(k * 1.25 - 0.25)), d0 = -(1 - c0) * 0.25, d1 = (1 - c1) * 0.4, s = up;
      for (let j = 0, o = 0; j < H; j++) { const v = j + 0.5 - Cy, first = v * s > 0, sv = squeeze(v, first ? c0 : c1), d = first ? d0 : d1; if (Math.abs(sv) > big + 1) { o += W; continue; } for (let i = 0; i < W; i++, o++) out[o] = tone(slim(i, sv, first ? c0 : c1), d); }
    } else if (way === 'scroll') {      // both edges are rolled in toward the rib; the tip lets go first
      const tube = Math.max(2.5, big * 0.2);
      for (let i = 0; i < W; i++) {
        const x = clamp((i - S) / len), M = line[i];
        for (const s of [-1, 1]) {
          const full = Math.max(0.6, s < 0 ? M - lo[i] : hi[i] - M),  q = i < S ? 1 : ease(k * 1.75 - 0.6 * (1 - x) - (s === up ? 0 : 0.15)), R = Math.min(full, thin + full * q), left = full - R, T = Math.min(tube, left * 0.5), end = R + T;
          for (let a = 0.5; a < end; a++) { const j = Math.floor(Cy + M + s * a), o = j * W + i; if (j < 0 || j >= H) continue; if (a <= R) out[o] = tone(a <= thin ? slim(i, M + s * a, 0.3) : get(i, M + s * a), left > 1 ? 0.3 * clamp(1 - (R - a) / tube) : 0); else { const z = (a - R) / T; out[o] = tone(mid, z > 0.8 ? 0.7 : 0.35 - 0.8 * Math.sin(PI * z)); } }      // the roll shows the leaf's plain back, round in the light
        }
      }
    } else if (way === 'fan') {      // pleats closed together around the end of the stalk
      const P = map.pivot === undefined ? S : (map.back + map.pivot) * SS, c = mix(0.1, 1, ease(k)), shut = (1 - c) * 0.42, pleat = PI / 7, { r: rs, a: as, most } = polar(map, P), lim = most * c;
      for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o++) {
        const y = j + 0.5 - Cy, r = rs[o]; if (i < P && y <= 2.5 && y >= -2.5 || r < 2) { out[o] = get(i, y); continue; }
        const a0 = as[o]; if (a0 > lim || a0 < -lim) { if (i > P && y <= thin && y >= -thin) out[o] = get(P + r, y); continue; } const a = a0 / c, sx = P + Math.cos(a) * r, sy = Math.sin(a) * r; if (sx < P && Math.abs(sy) <= 3.5) continue; const f = Math.floor(a / pleat + 0.5) & 1; let q = get(sx, sy); for (let e = 1.3, far = least * (1 - c) / c; !q && e <= far; e += 1.3) q = get(sx - Math.sin(a) * e, sy + Math.cos(a) * e) || get(sx + Math.sin(a) * e, sy - Math.cos(a) * e); out[o] = tone(q, f ? shut : -shut);      // the stalk itself is drawn where it is, above
      }
    } else if (way === 'swell') {      // a bead that grows long before it is wide
      const sx = mix(0.4, 1, k), sy = mix(0.85, 1, k);
      for (let j = 0, o = 0; j < H; j++) { const v = (j + 0.5 - Cy) / sy; for (let i = 0; i < W; i++, o++) out[o] = get(map.back * SS + (i + 0.5 - map.back * SS) / sx, v); }
    } else if (way === 'slide') {      // the tip comes out first, already grown; the rest follows from the sheath
      const far = (1 - k) * (w - map.back * SS), at = map.back * SS, slip = line[Math.min(w - 1, Math.floor(at + far))] - line[Math.floor(at)];      // slip: a curved leaf comes out where its base is
      for (let i = Math.max(0, Math.floor(at)); i < W; i++) { const u = i + far; if (u >= w) break; const c = mix(0.5, 1, clamp((i - at) / (len * 0.25) + ease(k * 2 - 1))); for (let j = 0; j < H; j++) out[j * W + i] = tone(slim(u, squeeze(j + 0.5 - Cy + slip - line[Math.floor(u)], c) + line[Math.floor(u)], c), 0); }
    } else {      // curl
      const { from, left, th, r0 } = coil, half = th / 2;
      for (let i = 0; i < Math.min(w, from); i++) { const c = i < S ? 1 : mix(Math.min(0.5, half / big), 1, ease((from - i) / (len * 0.34))); for (let j = 0; j < H; j++) { const sv = squeeze(j + 0.5 - Cy, c); if (Math.abs(sv) <= big + 1) out[j * W + i] = slim(i, sv, c); } }
      const M = line[Math.min(w - 1, Math.floor(from))], aM = Math.abs(M); let x = from, y = Cy + (aM <= thin ? M : Math.sign(M) * (thin + (aM - thin) * Math.min(0.5, half / big))), A = 0; const st = 0.4;
      for (let s = 0; s < left; s += st) {
        const i = Math.min(w - 1, Math.floor(from + s)), wide = Math.min(half, Math.max(1, Math.max(hi[i], -lo[i]) * 0.5) + 0.5), R = Math.sqrt(Math.max(1, r0 * r0 - s * th / PI)); A += up * st / R; x += Math.cos(A) * st; y += Math.sin(A) * st;
        for (let a = -wide; a <= wide; a += 0.45) { const X = Math.floor(x - Math.sin(A) * a), Y = Math.floor(y + Math.cos(A) * a); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const z = a * up / wide; out[Y * W + X] = z < -0.55 ? 1 + LEVELS : tone(mid, -0.35 * (z + 0.4)); }      // a dark line on the outside keeps the turns apart
      }
    }
    // the outline, where LeafRender may draw its thin dark edge
    for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o++) { const q = out[o]; if (!q || q >= RIM) continue; if (i < 3 || j < 3 || i >= W - 3 || j >= H - 3 || !out[o - 1] || !out[o + 1] || !out[o - W] || !out[o + W] || !out[o - 3] || !out[o + 3] || !out[o - 3 * W] || !out[o + 3 * W]) out[o] = q + RIM; }
    return { m: out, w: W, h: H, back: map.back, H: H / SS, screen: map.screen, L: map.L, stalk: map.stalk, reach: W / SS - map.back - 1, tone: map.tone };
  }

  // ---- first leaves: plain small ones low on the main stems, at nodes where the grown plant has none. They keep a young plant from standing bare.
  // Gives the same kind of entries as LeafPlan's leaves, with `gone`: when they start to wither.
  function early(p, plan, R) {
    if (!plan.leaves.length) return []; const used = new Set(plan.leaves.map(l => l.i)), bySeg = new Set(plan.leaves.map(l => l.seg)), ps = pose(p, 1, false), nodes = new Map();
    p.leaves.forEach((l, i) => { const s = p.segs[l.seg]; if (used.has(i) || bySeg.has(l.seg) || s.order > 0 || l.t !== undefined || s.u > 0.6 || l.birth > 0.5) return; if (!nodes.has(l.seg)) nodes.set(l.seg, []); nodes.get(l.seg).push({ l, i }); });
    const out = [], L = clamp(plan.len * 0.45, 4, 13), g = { ...p.lg, str: 'single', b: { ...p.lg.b, cut: 0, holes: 'none', edge: 'smooth', tip: 'plain', snake: 0 }, d: { ...p.lg.d, pat: 'none' } }; let last = null;
    for (const [seg, list] of [...nodes].sort((a, b) => a[1][0].l.birth - b[1][0].l.birth)) {
      if (out.length >= 8) break; const x = ps.ex[seg], y = ps.ey[seg]; if (y > GROUND - 2 || last && Math.hypot(x - last[0], y - last[1]) < L * 0.55) continue; last = [x, y];
      for (const { l, i } of list.slice(0, 2)) { const a0 = ps.abs[seg] + l.rel, size = L * (0.85 + 0.3 * R('early' + i)), [turn, short] = LeafPlan.fitIn(x, y, a0, size * (1 + g.stalk)); if (!short) continue;
        out.push({ i, seg, t: l.t, f: l.f, x, y, a: a0 + turn, rel: l.rel + turn, L: size * short, v: { g, size: 1, tone: 0, open: 1 }, p: 0, front: l.front, birth: l.birth, dur: l.dur, gone: Math.min(0.8, l.birth + l.dur + 0.12 + 0.2 * R('gone' + i)), end: 0.14 }); }
    }
    return out;
  }
  // ---- seed leaves: the very first ones, plain and rounder than the plant's own, on the young stem just above the soil. They come out of the bent shoot and wither early.
  // Two on most plants, one where leaves slide out from the base (as in grass), now and then three. Bulbs have none: they start from a bulb, not a seed.
  function seedLeaves(p, plan, way, R) {
    const f = p.segs[0]; if (!f || f.shape || p.gen.type === 'geophyte') return []; const ps = pose(p, 1, false), run = p.segs.filter(s => s.axis === f.axis && !s.stub), at = run.find(s => ps.ey[s.id] < GROUND - 6) || run[run.length - 1], seg = at.id, x = ps.ex[seg], y = ps.ey[seg]; if (at.birth > 0.3 || y > GROUND) return [];
    const n = way === 'slide' ? 1 : R('sl3') < 0.1 ? 3 : 2, b = p.lg.b, g = { ...p.lg, str: 'single', stalk: 0.15, b: { ...b, cut: 0, holes: 'none', edge: 'smooth', tip: 'plain', base: 'plain', snake: 0, waist: 0, asp: b.kind === 'long' && n > 1 ? Math.max(b.asp || 0, 0.3) : b.asp }, d: { ...p.lg.d, pat: 'none' } }, L = clamp((plan.len || 10) * 0.42, 4.5, 9), out = [], flip = R('slf') < 0.5 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const rel = flip * (n === 1 ? 0.5 : k === 2 ? 0.15 : k ? -1.05 : 1.05), a0 = ps.abs[seg] + rel, size = L * (0.92 + 0.16 * R('sls' + k)), [turn, short] = LeafPlan.fitIn(x, y, a0, size * 1.15); if (!short) continue;
      out.push({ i: 9000 + k, seg, x, y, a: a0 + turn, rel: rel + turn, L: size * short, v: { g, size: 1, tone: 0, open: 1 }, p: 0, front: false, birth: at.birth + at.dur * 0.3, dur: 0.15, gone: Math.min(0.6, at.birth + 0.3 + 0.08 * R('slg' + k)), end: 0.13, seed: true });
    }
    return out;
  }
  const describe = way => WAYS[way];
  return { WAYS, odds, roll, fit, stage, fold, early, seedLeaves, describe };
})();
