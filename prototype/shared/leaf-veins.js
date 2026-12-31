// Leaf veins: lines grown over a blade, whatever its shape. A trait of their own: any decoration can sit under them.
//   layout: how they run (feather, fan, curved, lightning…)     style: how the line looks (fine, double, dashed, soft…)
// roll() picks a plant's veins; trace() grows them for one blade as paths, which LeafShape.build() presses into the leaf's maps.
'use strict';
const LeafVeins = (() => {
  const PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const LAYOUTS = { none: 'No veins', midrib: 'Midrib only', feather: 'Feather', curved: 'Curved', parallel: 'Parallel', fan: 'Fan', forks: 'Forking', lightning: 'Lightning', wander: 'Wandering', ribs: 'Ribs', web: 'Web' };
  const STYLES = { fine: 'Fine', tapered: 'Tapered', bold: 'Bold', double: 'Double', dashed: 'Dashed', dotted: 'Dotted', soft: 'Soft' };

  // Which layouts a blade can carry, and how likely. Cut leaves and rows of holes ask for veins that follow them.
  function options(g) {
    const b = g.b, small = g.str !== 'single';
    if (g.flesh) return { none: 6, midrib: 1, parallel: 1.2, lightning: 0.4, ribs: 0.6 };
    if (b.kind === 'radial') return b.cut ? { fan: 4, forks: 1, web: 0.7, lightning: 0.5, none: 1.5 } : { fan: 1.6, forks: 1.8, web: 1, lightning: 0.8, none: 1.5 };
    if (b.cut || b.holes === 'slots') return { feather: 5, midrib: 1, none: 1.5 };
    if (b.out === 'needle') return { none: 1 };
    if (b.out === 'ribbon') return { midrib: 2, parallel: 2, ribs: 0.8, feather: 0.6, wander: 0.5, none: 1.8 };
    const w = { feather: 3, curved: 1.4, parallel: 0.8, fan: b.base === 'plain' ? 0.7 : 1.8, lightning: 0.9, wander: 0.6, ribs: 0.7, forks: 0.6, midrib: 1, none: 3 };
    if (small) { w.midrib = 3; w.none = 3; w.feather = 2; }
    return w;
  }
  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w);
  // R: the plant's keyed random numbers; opts can fix the layout or the style
  function roll(R, g, opts = {}) {
    const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };
    return {
      lay: opts.veins || pick(say('veins', options(g)), R('vlay')), style: opts.vstyle || pick(say('vstyle', { fine: 3, tapered: 2.6, bold: 0.9, double: 0.8, dashed: 1, dotted: 0.6, soft: 1.4 }), R('vsty')),
      n: R('vn'), slant: R('vsl') < 0.12 ? R.in('vsl2', -0.5, 0) : R.in('vsl2', 0.15, 1.5), bend: R('vb') < 0.6 ? R.in('vb2', 0, 0.5) : R.in('vb2', -0.35, 1.2), alt: R('valt') < 0.45, sub: R('vsub') < 0.5,
      reach: R('vre') < 0.4 ? 0 : R.in('vre2', 0.05, 0.4), wob: R('vwo') < 0.7 ? R.in('vwo2', 0, 0.25) : R.in('vwo2', 0.4, 1), k: R('vk'),
    };
  }

  // m: what the blade tells about itself (see makeBlade). Paths come back in the blade's own x, y.
  // P: points; w: [start, end] width in pixels; main: may run on across a hole
  function trace(V, m, own, hash) {
    const { L, W } = m, H = k => hash(k, 71, own), out = [];
    if (V.lay === 'none' || L < 13) return out;
    const lay = L < 24 ? 'midrib' : V.lay, gap = Math.max(5.5, L * mix(0.24, 0.085, V.n));
    const big = clamp(L / 90, 0.6, 2.4), base = V.style === 'bold' ? 2.3 * big : V.style === 'tapered' ? 2.6 * big : V.style === 'soft' ? 1.6 : V.style === 'double' ? 1 : 1, tip = V.style === 'bold' ? 1.6 * big : 1;
    const wob = (s, k, a) => V.wob * a * (Math.sin(s * 0.11 + H(k) * 9) + 0.6 * Math.sin(s * 0.23 + H(k + 1) * 9));
    if (m.kind === 'long') {
      const add = (P, rank, main) => { if (P.length > 1) out.push({ P: P.map(([u, v]) => m.world(u, v)), w: rank ? [mix(1, base, 0.55), 1] : [base, tip], main, rank }); };
      const sides = [m.mirror, -m.mirror].map((s, i) => [s, i]), line = f => { const P = []; for (let i = 0; i <= 40; i++) { const u = L * i / 40; P.push([u, f(u)]); } return P; };
      const mid = u => wob(u, 3, 0.7), midrib = () => add(line(mid), 0, true);
      if (lay === 'midrib') midrib();
      else if (lay === 'feather') {
        midrib(); const step = m.lobes ? m.lobes.step * (m.lobes.step > 26 && V.n > 0.6 ? 0.5 : 1) : m.slots ? m.slots.step : gap, sl = m.lobes ? m.lobes.slant : m.slots ? 0.8 : V.slant;
        for (const [s, i] of sides) {
          const ph = m.lobes ? 0.5 - (m.lobes.alt && i ? 0.5 : 0) : m.slots ? -(i * 0.23) - m.slots.shift : (V.alt && i ? 0.5 : 0) + H(20) * 0.8;
          for (let j = -2; j < 60; j++) {
            const u0 = (j + ph) * step + (m.lobes || m.slots ? 0 : (H(j * 2 + i + 100) - 0.5) * step * 0.25); if (u0 < L * 0.03) continue; if (u0 > L * 0.95) break;
            const P = [], N = 16; for (let q = 0; q <= N; q++) { const v = W * 1.5 * q / N; P.push([u0 + sl * v + (m.lobes ? 0 : V.bend * v * v / W) + wob(v, j * 3 + i, 0.8) * q / N, s * v + mid(u0) * (1 - q / N)]); } add(P, 1);
            if (V.sub && L > 80 && step > 13) for (let q = 3, sd = 1; q < 12; q += 2, sd = -sd) { const [a, b] = P[q], d = step * 0.42; add([[a, b], [a + sd * d * 0.5, b + s * d * 0.28], [a + sd * d, b + s * d * 0.35]], 2); }
          }
          if (m.back > 4) for (const a of [1.95, 2.45]) add([[0, 0], [Math.cos(a) * L * 0.25, s * Math.sin(a) * L * 0.25], [Math.cos(a) * L * 0.6, s * Math.sin(a) * L * 0.6]], 1);
        }
      } else if (lay === 'curved') {      // veins that leave the midrib low and sweep up with the edge to the tip
        midrib(); const n = Math.max(1, Math.min(5, Math.floor(mix(1.5, 5.5, V.n)), Math.floor(W / 5)));
        for (const [s, i] of sides) for (let j = 0; j < n; j++) { const f = (j + 1) / (n + 0.8), u0 = L * (0.03 + 0.34 * V.k * (1 - f)), P = []; for (let q = 0; q <= 34; q++) { const u = mix(u0, L * 0.985, q / 34), r = clamp((u - u0) / (L * 0.32)); P.push([u, s * m.half(u, i) * f * Math.sin(r * PI / 2) + wob(u, j * 5 + i, 0.6)]); } add(P, 1); }
      } else if (lay === 'parallel' || lay === 'wander') {
        const n = Math.max(1, Math.min(lay === 'wander' ? 3 : 7, Math.round(mix(1, 7, V.n)), Math.floor(W / 3.6))), loose = lay === 'wander'; if (!loose || V.k < 0.4) midrib();
        for (const [s, i] of sides) for (let j = 0; j < n; j++) { const f = (j + 1) / (n + 1); add(line(u => { const h = m.half(u, i); return s * h * f + (loose ? h * (0.26 * Math.sin(u / L * (5 + 7 * V.k) + H(j * 2 + i) * 7) + 0.1 * Math.sin(u / L * 17 + H(j * 2 + i + 9) * 7)) : wob(u, j * 5 + i, 0.4)); }), 1, true); }
      } else if (lay === 'fan') {         // everything from the stalk
        midrib(); const n = Math.max(1, Math.round(mix(1, 5, V.n))), open = Math.min(...[0.06, 0.12, 0.2, 0.3].map(f => Math.atan2(m.half(L * f, 0), L * f))), top = m.back > 4 ? 2.3 : clamp(open, 0.12, 1.35) * mix(0.8, 1.05, V.k);      // as wide as the base allows
        for (const [s, i] of sides) for (let j = 0; j < n; j++) { const a0 = top * (j + 1) / (n + 0.3) * (0.92 + 0.16 * H(j + i * 9)); let a = a0, x = 0, y = 0; const P = [[0, 0]]; for (let q = 0; q < 40; q++) { a -= V.bend * 0.03; x += Math.cos(a) * L * 0.03; y += Math.sin(a) * L * 0.03; P.push([x, s * y]); } add(P, 1);
          if (V.sub && L > 60) for (let q = 6, sd = 1; q < 34; q += 5, sd = -sd) { const A = a0 + sd * 0.6, d = L * 0.13, [px, py] = P[q]; add([[px, py], [px + Math.cos(A) * d, py + s * Math.sin(A) * d]], 2); } }
      } else if (lay === 'ribs') {        // bands across the blade, no midrib
        const c = mix(-0.5, 0.9, V.k); for (let u0 = gap * 0.6 - W; u0 < L + W; u0 += gap) { const P = []; for (let q = -14; q <= 14; q++) { const v = W * 1.4 * q / 14; P.push([u0 + c * v * v / W + wob(v, 5, 1.2), v]); } add(P, 1, true); }
      } else if (lay === 'lightning' || lay === 'forks') grow(out, m, [0], L, gap, lay === 'forks');
    } else {
      const S = m.S, add = (P, rank, main) => out.push({ P, w: rank ? [mix(1, base, 0.55), 1] : [base, tip], rank, main }), n = m.rays || Math.max(3, Math.round(S * L * 0.62 / Math.max(gap, 6))), at = i => S >= PI && !m.rays ? i / n * 2 * PI - PI : -S + (i + 0.5) / n * 2 * S;
      if (lay === 'midrib') { if (m.rays) for (let i = 0; i < n; i++) add([[0, 0], [Math.cos(at(i)) * L * 1.6, Math.sin(at(i)) * L * 1.6]], 0); else add([[0, 0], [L * 1.6, 0]], 0); }
      else if (lay === 'lightning' || lay === 'forks') { const c = m.rays || Math.max(2, Math.min(7, Math.round(S * 1.6))); grow(out, m, Array.from({ length: c }, (_, i) => S >= PI && !m.rays ? i / c * 2 * PI + H(4) : -S + (i + 0.5) / c * 2 * S), L, gap, lay === 'forks'); }
      else for (let i = 0; i < n; i++) {
        const a = at(i) + (m.rays ? 0 : (H(i + 40) - 0.5) * 0.12), P = []; for (let q = 0; q <= 24; q++) { const r = L * 1.6 * q / 24, A = a + wob(r, i * 3, 1.2) / Math.max(r, 9); P.push([Math.cos(A) * r, Math.sin(A) * r]); } add(P, 0);
        if (lay === 'web') { const st = Math.max(7, gap), arcs = [[a, i + 1 < n ? at(i + 1) : S >= PI ? at(0) + 2 * PI : S]]; if (!i && S < PI) arcs.push([a, -S]); for (const [a, b] of arcs) for (let r = st; r < L * 1.4; r += st * (1 + r / L * 0.35)) { const Q = []; for (let q = 0; q <= 8; q++) { const f = q / 8, R = r * (1 - (0.05 + 0.2 * V.k) * Math.sin(PI * f) * (Math.abs(b - a) > 0.9 ? 1.6 : 1)), A = mix(a, b, f); Q.push([Math.cos(A) * R, Math.sin(A) * R]); } add(Q, 1); if (m.rays) add([...Q].reverse(), 1); } }
        else if (V.sub && L > 45 && m.rays && m.rays < 13) for (let r = L * 0.3, sd = 1; r < L * 1.3; r += Math.max(6, gap * 0.7)) for (sd of [-1, 1]) { const A = a + sd * 0.62, d = L * 0.3, x = Math.cos(a) * r, y = Math.sin(a) * r; add([[x, y], [x + Math.cos(A) * d, y + Math.sin(A) * d]], 1); }
      }
    }
    return out;

    // branching growth: forks split evenly, lightning jumps about and throws side shoots
    function grow(out, m, starts, L, gap, even) {
      let count = 0; const turn = even ? 0.07 : 0.55, seg = even ? 4 : Math.max(4, L * 0.045), roots = starts.length + (even && m.kind === 'long' ? 2 : 0), deepest = Math.min(5, Math.floor(Math.log2(130 / roots)), Math.max(1, Math.floor(L / 16)));
      const go = (x, y, a, a0, len, rank, key) => {
        if (count++ > 160 || len < 4) return; const P = [[x, y]], N = Math.max(1, Math.round(len / seg)); let since = 0;
        for (let i = 0; i < N; i++) {
          a += (hash(key, i, own) - 0.5) * 2 * turn + (a0 - a) * 0.3 - (rank === 0 && m.kind === 'long' ? clamp(y / m.W, -1, 1) * 0.35 : 0); x += Math.cos(a) * seg; y += Math.sin(a) * seg; P.push([x, y]); since += seg;
          if (!even && rank < 3 && since > gap * (0.7 + 0.8 * hash(key, i + 300, own))) { since = 0; const s = hash(key, i + 600, own) < 0.5 ? -1 : 1; go(x, y, a0 + s * mix(0.5, 1, V.k), a0 + s * mix(0.4, 0.9, V.k), (len - i * seg) * mix(0.4, 0.7, hash(key, i + 900, own)), rank + 1, key * 7 + i + 1); }
        }
        out.push({ P: m.kind === 'long' ? P.map(([u, v]) => m.world(u, v)) : P, w: rank ? [Math.max(1, base * 0.75 ** rank), 1] : [base, tip], main: rank === 0, rank });
        if (even && rank < deepest) { const s = mix(0.16, 0.42, V.k) / (1 + rank * 0.25); for (const d of [-1, 1]) go(x, y, a + d * s, a + d * s, len * (0.82 + 0.36 * hash(key, d + 5, own)), rank + 1, key * 2 + (d > 0 ? 1 : 0)); }
      };
      const first = L * mix(1.5, 1.15, V.n) / (deepest + 1);
      starts.forEach((a, i) => go(0, 0, a, a, even ? first : L * (m.kind === 'long' ? 1 : 1.4), 0, i + 2));
      if (even && m.kind === 'long') for (const s of [-1, 1]) go(0, 0, s * 0.6, s * 0.5, first, 1, 40 + s);
    }
  }

  // Press the paths into the leaf's maps: vd = distance to the nearest line's edge in pixels (below 0: on the line). core: the gap inside a double line.
  function press(paths, V, b, no, map) {
    const { w, h, back, H, id, d, vd, SS } = map, L = b.L, dash = V.style === 'dashed' ? Math.max(5, L * 0.07) : 0, dots = V.style === 'dotted' ? Math.max(4.5, L * 0.05) : 0, off = V.style === 'double' ? clamp(L / 55, 1.4, 3) : 0;
    const margin = V.reach * b.D * 0.7;
    for (const p of paths) {
      let len = 0; const { P } = p; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const two = off && p.rank === 0 ? off : 0; let s = 0, seen = false, stop = false, deep = 0;
      for (let i = 1; i < P.length && !stop; i++) {
        const [ax, ay] = P[i - 1], [bx, by] = P[i], l = Math.hypot(bx - ax, by - ay), N = Math.max(1, Math.ceil(l * SS));
        for (let q = 0; q < N; q++, s += l / N) {
          const x = mix(ax, bx, q / N), y = mix(ay, by, q / N), X = (b.x + x * b.c - y * b.s + back) * SS, Y = (b.y + x * b.s + y * b.c + H / 2) * SS, cx = Math.floor(X), cy = Math.floor(Y);
          if (cx < 1 || cy < 1 || cx >= w - 1 || cy >= h - 1) { if (seen) { stop = true; break; } continue; }
          const on = id[cy * w + cx] === no; if (on) seen = true; else { if (!p.main && (seen || s > 5)) { stop = true; break; } continue; }
          const dc = d[cy * w + cx]; if (dc > deep) deep = dc;
          if (p.rank && dc < margin && deep > margin) { if (!p.main) { stop = true; break; } continue; }      // stops short of the edge, but always starts at its root
          if (dash && (s + p.rank * 3) % dash > dash * 0.58) continue; if (dots && s % dots > 0.7) continue;
          const half = dots ? clamp(L / 75, 0.8, 2) : Math.max(0.55, mix(p.w[0], p.w[1], clamp(s / Math.max(8, Math.min(len, L)))) / 2), r = Math.ceil((half + two + 1.6) * SS);
          for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const ix = cx + k, iy = cy + j; if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue; const o = iy * w + ix; if (id[o] !== no) continue; const D = Math.hypot(ix + 0.5 - X, iy + 0.5 - Y) / SS; if (two && D < two - 0.55) { map.core[o] = 1; continue; } const E = (two ? Math.max(0, D - two) : D) - half; if (E < vd[o]) vd[o] = E; }
        }
      }
    }
  }
  return { LAYOUTS, STYLES, roll, trace, press };
})();
if (typeof module !== 'undefined') module.exports = LeafVeins;
