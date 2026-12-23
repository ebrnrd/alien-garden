// Root renderer: the stems' hard pixels and screen-fixed dither, in two shades of one pale hue.
//   relief: what the shape does along the root (rings, wrinkles, beads, lumps…): it changes the outline and catches the light
//   marks:  a drawn pattern, rarer than on stems
// In the soil the lit side has no edge line: the pale root itself stands out from the black. A root in front leaves a thin gap of soil around it.
// The soil coat: under the ground every root is evenly darkened with its own shading colour, a different amount on each, more on fine roots and on those at the back.
// Roots start in the stem's colours and pass to their own, dot by dot: those that leave the stem in the air on their way down to the soil,
// all others over a stretch of root below the ground line. The soil coat comes in together with the root colours.
'use strict';
const RootRender = (() => {
  const LR = LeafRender, M = StemRender.mesh, { hash } = LR, { noise } = LeafDeco, PI = Math.PI, LEVELS = 16, GAP = 254, NONE = 255;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, fr = x => x - Math.floor(x), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  let size = 0, tone, tone2, fade, bare, owner, soft, ill;
  function room(n) { M.room(n); if (size !== n) { size = n; tone = new Uint8Array(n); tone2 = new Uint8Array(n); fade = new Uint8Array(n); bare = new Float32Array(n); owner = new Int32Array(n); soft = new Uint8Array(n); ill = new Uint8Array(n); } ill.fill(0); tone.fill(NONE); fade.fill(0); owner.fill(0); soft.fill(0); }

  // ---------------------------------------------------------------- relief. l: { kind, amp, period, k, w: usual half-width in pixels, seed }
  // width: how much wider or thinner here; groove: 0..1, how deep in a fold this place lies
  const per = l => ({ ringed: Math.max(5, l.w * mix(0.6, 1.2, l.period)), wrinkled: Math.max(4, l.w * 0.5), beaded: Math.max(6, l.w * mix(2, 3.6, l.period)), jointed: l.seg || Math.max(11, l.w * mix(3, 6.5, l.period)), spindle: Math.max(26, l.w * mix(7, 12, l.period)), twisted: Math.max(13, l.w * mix(2.6, 5, l.period)) })[l.kind];
  const folds = (l, u) => u / l.p + noise(u / l.p / 2.3 + 11, 3, l.seed) * 1.8, live = (l, u) => ease((noise(u / Math.max(18, l.w * 6) + 5, 8, l.seed) - 0.32) * 4);
  function width(l, u, side) {
    const s = l.s; if (!s) return 1;
    switch (l.kind) {
      case 'ringed': return 1 - 0.24 * s * Math.pow(Math.abs(fr(u / l.p) * 2 - 1), 5);
      case 'wrinkled': return 1 - 0.26 * s * live(l, u) * Math.pow(Math.abs(fr(folds(l, u)) * 2 - 1), 3);
      case 'beaded': { const x = fr(u / l.p) * 2 - 1; return mix(1, 0.4 + 0.95 * Math.sqrt(1 - x * x), s); }
      case 'jointed': { const d = (0.5 - Math.abs(fr(u / l.p) - 0.5)) * l.p / Math.max(2, l.w * 0.45); return 1 - 0.1 * s + 0.42 * s * Math.exp(-d * d) - 0.2 * s * Math.exp(-d * d * 9); }
      case 'spindle': return 1 + s * (0.8 * Math.pow(Math.sin(PI * (u / l.p + noise(u / l.p + 3, 4, l.seed) * 0.5)), 2) - 0.4);
      case 'lumpy': { const a = Math.max(5, l.w * 1.3), n = noise(u / a + 20, side * 7 + 20, l.seed), i = Math.floor(u / a / 1.7), h = hash(i, side + 4, l.seed), x = fr(u / a / 1.7) * 2 - 1; return 1 + s * ((n - 0.5) * 0.7 + (h > 0.6 ? 0.55 * Math.sqrt(1 - x * x) * h : 0)); }
      case 'twisted': return 1 + 0.2 * s * (Math.abs(Math.sin(PI * u / l.p)) - 0.5);
      default: return 1;
    }
  }
  function groove(l, u, phi, hw) {
    switch (l.kind) {
      case 'ringed': return clamp(1.5 - (0.5 - Math.abs(fr(u / l.p) - 0.5)) * l.p / 0.9);
      case 'wrinkled': { const f = fr(folds(l, u)); return live(l, u) * clamp(1.5 - (0.5 - Math.abs(f - 0.5)) * l.p / 0.8); }
      case 'beaded': return clamp(1.4 - (0.5 - Math.abs(fr(u / l.p) - 0.5)) * l.p / 1.1);
      case 'jointed': return clamp(1.6 - (0.5 - Math.abs(fr(u / l.p) - 0.5)) * l.p / 0.9);
      case 'twisted': return clamp(1.5 - Math.abs(Math.sin(phi + PI * u / l.p * l.hand)) * hw / 1.1);
      case 'ridged': { const rib = PI / l.ribs; return Math.abs(phi) > 1.25 ? 0 : clamp(1.3 - (0.5 - Math.abs(fr((phi + 0.35 * noise(u / 30, 5, l.seed) + l.k) / rib) - 0.5)) * rib * hw * Math.cos(phi) / 0.8); }
      default: return 0;
    }
  }
  const BODY = { bulb: 1, corm: 1, tuber: 1, pod: 1, rhizome: 1 };
  function reliefOf(A, sp, px) {
    const w = A.r * px * (A.role === 'root' ? 0.75 : 0.9), body = BODY[A.role], l = { kind: sp.relief, amp: sp.amp, period: sp.period, k: sp.k, hand: sp.hand, w: Math.max(1, w), seed: sp.seed + A.id * 13, ribs: 5 + Math.round(sp.n * 4) };
    if (A.role === 'crown' || A.role === 'neck' || A.role === 'bulb' || A.role === 'corm') l.kind = 'smooth'; if (A.role === 'rhizome') { l.kind = 'jointed'; l.seg = A.seg * px; }
    if (A.role === 'pod' && ['beaded', 'spindle', 'jointed', 'twisted'].includes(l.kind)) l.kind = 'ridged'; if (A.role === 'tuber') { if (['beaded', 'jointed', 'spindle', 'twisted'].includes(l.kind)) l.kind = 'lumpy'; }
    const big = Math.max(...A.pts.map(p => p.r)) * px; if (A.role === 'tuber' || A.bumps && A.bumps.length) l.w = Math.max(l.w, big * 0.55); if (body && A.role !== 'rhizome') l.amp *= 0.5;
    l.s = l.kind === 'smooth' || l.kind === 'ridged' ? 0 : l.amp * clamp((l.w - (l.kind === 'beaded' || l.kind === 'spindle' ? 0.4 : 1.1)) / 1.4); l.p = per(l); return l;
  }

  // ---------------------------------------------------------------- one root as a strip, at its moment of growth
  // What stores is thin for a long time and fills up late. full: how far a storage body has swollen (1: grown), fill: the same for a swelling on a root
  let CARE = null;      // what care did to the roots, while they are being drawn
  // a store fills with what the plant can spare
  const full = (A, t) => { const z = clamp((t - A.birth) / Math.max(0.05, 1 - A.birth)), q = z >= 1 ? 1 : 0.3 * ease(z / 0.15) + 0.7 * ease((z - 0.3) / 0.7); return CARE ? q * Care.mean(CARE, 'store', A.real ? 'real' : 'root', A.birth, Math.max(0.05, 1 - A.birth), t) : q; }, fill = (A, t) => ease(((t - A.birth) / Math.max(0.05, 1 - A.birth) - 0.3) / 0.7);
  // roots that sit on a storage body move along as it swells, and those on a crown move apart as it gets wider. m: what was worked out already
  function carried(A, by, t, m) {
    let d = m.get(A.id); if (d) return d; const P = A.parent && by.get(A.parent), H = A.on ? by.get(A.on) : P && P.swell ? P : null; d = [0, 0];
    if (H) { const h = carried(H, by, t, m), k = full(H, t) - 1; d = [h[0] + (A.pts[0].x - H.pts[0].x) * k, h[1] + (A.pts[0].y - H.pts[0].y) * k]; } else if (P) { d = carried(P, by, t, m); if (P.role === 'crown') d = [d[0] + (A.pts[0].x - P.pts[0].x) * (thickness(P, t) - 1), d[1]]; } m.set(A.id, d); return d;
  }
  const thickness = (A, t) => mix(mix(0.45, 0.28, clamp((A.r - 2.5) / 4)), 1, ease((t - A.birth) / Math.max(0.05, 1 - A.birth)));      // a young root is thin; one that gets fat starts even thinner
  // how much of its length a root got, and whether it came at all: side roots need care, and a root long enough to grow from
  const part = A => A.real ? 'real' : 'root', share = (A, t) => CARE && A.role === 'root' ? Care.mean(CARE, A.top ? 'hang' : 'root', part(A), A.birth, A.dur, t) : 1;
  function missing(A, by, m) {
    if (m.has(A.id)) return m.get(A.id); const P = A.parent && by.get(A.parent); let no = !!A.off || !!P && missing(P, by, m);
    if (!no && P && P.role === 'root' && A.role === 'root') no = CARE.hash('root' + A.id) > Care.look(CARE, 'side', Care.when(CARE, part(A), A.birth)) || A.from - P.from > P.len * share(P, A.birth) + 1; m.set(A.id, no); return no;
  }
  // Trouble in the soil (Signs), while such roots are being drawn: { dry, wet, poor, rich: 0..1, young: how much the plant still has to grow, seed, inks; patch: dark patches, creep: dead tips reach further (both only in signs-draft.js) }. Without it nothing here changes a root
  let AIL = null;
  const side = (A, by) => { const P = A.parent && by.get(A.parent); return A.role === 'root' && !!P && P.role === 'root' && (A.from - P.from < P.len * 0.93 || A.order > 1 && !AIL.kids.has(A.id)); };      // where a root forks at its end, only the last twigs count as side roots
  const length = (A, t) => (1 - Math.pow(1 - clamp((t - A.birth) / A.dur), 1.6)) * share(A, t);      // how much of its length a healthy root has now
  // How long every root is in troubled soil. Trouble costs side roots, the fine ones first; what is long already keeps its length, only a young plant's roots stay short or run ahead.
  // A root that forks at its end goes on in its forks: the whole run pulls back from its real tips, and what stands on it goes before its place is reached, so nothing vanishes at once
  // len: length now, tail: how much further it is from a root's end to the real tip, whole: the length of the whole run
  function plan(sys, now, clock) {
    const { dry, wet, poor, rich, young, seed } = AIL, { by } = sys, list = [...sys.axes].sort((a, b) => a.from - b.from || a.id - b.id).filter(A => A.role === 'root'), root = A => { const P = A.parent && by.get(A.parent); return P && P.role === 'root' ? P : null; }, forks = A => { const P = root(A); return P && A.from - P.from >= P.len * 0.93 ? P : null; };
    const sound = new Map(), full = new Map(), after = new Map(), rest = new Map(), len = new Map(), tail = new Map(), whole = new Map(), get = (m, A) => m.get(A.id) || 0, loss = Math.max(0.8 * poor, 0.6 * dry, 0.5 * rich), stay = 1 - 0.55 * rich * Math.min(1, young * 1.6);
    for (const A of list) { const q = length(A, A.real ? now : clock); sound.set(A.id, A.len * q); full.set(A.id, A.len * (poor && !side(A, by) ? 1 - Math.pow(1 - q, 1 + 2 * poor) : q)); }
    const longest = (m, of) => { for (let i = list.length - 1; i >= 0; i--) { const A = list[i], P = forks(A); if (P && get(of, A) > 0) m.set(P.id, Math.max(get(m, P), get(of, A) + get(m, A))); } }; longest(after, full);
    for (const A of list) {
      const P = root(A), F = forks(A), own = get(full, A), fate = side(A, by) ? clamp(1 - (loss - hash(A.id, 31, seed) * (A.fine ? 0.85 : 1.15)) / 0.5) : 1; let left;
      if (F) left = get(rest, F) - get(full, F); else { left = (own + get(after, A)) * fate * stay; if (P) { const at = A.from - P.from, need = Math.min(8, get(sound, P) - at), room = get(len, P) - at; left *= need > 0 ? clamp(room / need) : room > -1 ? 1 : 0; } }
      rest.set(A.id, left); len.set(A.id, Math.max(0, Math.min(own * (F ? fate : 1), left)));
    }
    longest(tail, len); for (const A of list) { const F = forks(A); whole.set(A.id, F ? get(whole, F) : get(len, A) + get(tail, A)); } return { len, tail, whole, sound };
  }
  function strip(A, l, sp, t, px, D0, by, soil) {
    const ail = AIL && A.role !== 'neck' && A.role !== 'crown' ? AIL : null;
    const g = clamp((t - A.birth) / A.dur); if (g <= 0) return null; const grown = A.swell ? full(A, t) : A.role === 'root' && AIL ? AIL.len.get(A.id) / A.len : length(A, t), P = A.pts, o = P[0], neck = A.role === 'neck', late = A.bumps && A.bumps.length ? fill(A, t) : 1, S = M.strip(), K = A.swell ? grown : 1, end = A.swell ? A.len * grown : A.len * grown, fat = A.swell ? grown : thickness(A, t);
    if (end * px < 2) return null; const n = Math.max(3, Math.ceil(end * px / 1.4)), step = P[1].u - P[0].u, MIN = 0.78, tip = A.tip || (A.role === 'root' ? sp.tip : 'thin'), R = [];
    for (let i = 0; i <= n; i++) {
      const s = end * i / n / K, f = Math.min(P.length - 1.001, s / step), j = Math.max(0, Math.floor(f)), v = f - j, a = P[j], b = P[j + 1], left = end * (1 - i / n) * px, u = end * i / n * px; let r = mix(a.r, b.r, v); if (late < 1) r = mix(mix(a.b, b.b, v), r, late); r *= (neck ? mix(fat, A.now ?? 1, clamp(s / A.len)) : fat) * px;      // a neck is as wide as its stem is by now
      if (!A.swell && !neck && g < 1) r *= clamp(0.3 + left / Math.max(8, r * 5));      // the growing end is always slim
      if (tip === 'thin' && !A.swell) r *= Math.pow(clamp(left / Math.max(5, r * 4.5)), 0.6); else if (tip === 'club' || tip === 'bud') { const z = left / Math.max(3, r * 1.7); r *= 1 + (tip === 'club' ? 0.65 : 0.12) * Math.exp(-(z - 0.6) * (z - 0.6) * 1.6); }
      const foot = A.parent && A.role !== 'spike' ? 1 + 0.45 * Math.exp(-u / Math.max(2, r * 1.3)) : 1; r *= foot;      // a side root is wider where it joins
      const rel = r > 1.1 ? clamp(left / 8) * clamp(u / 6) : 0, x0 = o.x + D0[0] + (mix(a.x, b.x, v) - o.x) * K, y0 = o.y + D0[1] + (mix(a.y, b.y, v) - o.y) * K; let x = x0, y = y0;
      if (ail) {      // only below the soil. Bends come from the place, so a side root stays on its bent parent
        const z = clamp((y0 - soil / px) / 5); if (ail.dry && !A.swell) { const e = 5 * ail.dry * z; x += e * (noise(x0 / 3.4 + 9, y0 / 3.4 + 9, ail.seed) - 0.5); y += e * 0.6 * (noise(x0 / 3.4 + 50, y0 / 3.4 + 50, ail.seed) - 0.5); }
        r *= 1 - z * mix(1, 0.45, clamp((r / px - 3) / 5)) * Math.min(0.55, A.swell ? 0.16 * ail.dry : 0.45 * ail.dry + 0.38 * ail.poor); if (!A.swell && !ail.tail.has(A.id)) { const q = left / px; r += z * px * (0.9 * ail.rich * Math.exp(-((q - 1) ** 2) / 2.2) + 0.55 * ail.wet * Math.exp(-((q - 2.5) ** 2) / 9)); }
      }
      R.push({ x: x * px, y: y * px, a: mix(a.a, b.a, v), u, hl: Math.max(MIN, r * mix(1, width(l, u, 1), rel)), hr: Math.max(MIN, r * mix(1, width(l, u, -1), rel)) });
    }
    const m0 = R[0], cap = (m, dir, D) => { const c = Math.max(2, Math.ceil(D / 1.3)); for (let k = 1; k <= c; k++) { const z = dir > 0 ? k / c : 1 - (k - 1) / c, q = Math.sqrt(Math.max(0, 1 - z * z)), A2 = PI / 2 - m.a; M.cut(S, m.x + Math.cos(A2) * D * z * dir, m.y + Math.sin(A2) * D * z * dir, A2, m.hl * q, m.hr * q, m.u + D * z * dir, dir > 0 ? z * 0.9 : -z * 0.5, 0); } };
    cap(m0, -1, Math.min(m0.hl, m0.hr) * (A.swell || neck ? 0.25 : 1));
    R.forEach((m, i) => { const a = R[Math.max(0, i - 2)], b = R[Math.min(n, i + 2)], q = -(b.hl + b.hr - a.hl - a.hr) / 2 / Math.max(2, b.u - a.u) * 0.8; M.cut(S, m.x, m.y, PI / 2 - m.a, m.hl, m.hr, m.u, clamp(q, -0.8, 0.8), 0); });
    const e = R[n]; cap(e, 1, Math.min(e.hl, e.hr) * (A.swell ? 0.3 : 1)); S.len = end * px; S.R = Math.max(...S.hw); S.pts = R; return S;
  }

  // ---------------------------------------------------------------- marks: distance in pixels to the nearest one
  const wrap = { bands: (u, c, phi, hw, p, l) => { const q = Math.max(7, p * 1.5); return (Math.abs(fr((u - hw * 0.3 * c * c) / q + noise(u / q / 3, 2, l.seed) * 0.6) - 0.5) - mix(0.1, 0.26, l.cover)) * q; },
    lines: (u, c, phi, hw, p, l) => { const rib = PI / l.ribs; return Math.abs(phi) > 1.3 ? 9 : Math.abs(fr((phi + 0.12 * Math.sin(u / 26 + l.seed)) / rib) - 0.5) * rib * hw * Math.cos(phi) - 0.55 + (noise(u / 14, Math.floor((phi + 4) / rib) * 5.3, l.seed) < 0.36 ? 2 : 0); } };
  // skins of the storage organs
  const SKIN = {
    meridians: (u, c, phi, hw, S, l) => { const rib = PI / l.ribs; return Math.abs(phi) > 1.35 ? 9 : Math.abs(fr((phi + 0.02 * u * 0.1) / rib) - 0.5) * rib * hw * Math.cos(phi) - 0.6; },
    shells: (u, c, phi, hw, S, l) => { const t = u / S.len, k = (1 - t) * 2.2 + Math.abs(c) * 1.25 + 0.15 * Math.sin(phi * 2 + l.k * 6), q = 0.62; return Math.abs(fr(k / q) - 0.5) * q * S.R * 0.8 - 0.65; },
    scales: (u, c, phi, hw, S, l) => { const p = Math.max(9, S.R * 0.55), row = Math.floor(u / p), y = fr(u / p), x = fr(phi * S.R / p / 0.9 + (row & 1) * 0.5) - 0.5; return (Math.abs(1 - y - (0.25 + 2.6 * x * x)) * p) * 0.62 - 0.6; },
    rings: (u, c, phi, hw, S, l) => { const p = Math.max(5, S.R * mix(0.22, 0.42, l.period)); return Math.abs(fr((u + S.R * 0.3 * (1 - c * c)) / p + 0.3 * noise(phi * 2 + 5, u / p / 2, l.seed)) - 0.5) * p - 0.65; },
    eyes: (u, c, phi, hw, S, l) => { const p = Math.max(12, S.R * 0.95), i = Math.floor(u / p), j = Math.floor(phi * S.R / p + 9 + (i & 1) * 0.5), h = hash(i, j, l.seed); if (h < 0.35 || Math.abs(phi) > 1.2) return 9; const x = (fr(u / p) - 0.5 - (h - 0.6) * 0.4) * p, y = (fr(phi * S.R / p + 9 + (i & 1) * 0.5) - 0.5) * p, a = Math.hypot(x + 1.5, y * 0.55); return Math.min(Math.abs(a - 2.6) - 0.65 + (x + 1.5 < 0 ? 3 : 0), Math.hypot(x, y) - 0.9); },
  };
  const skinOf = (A, sp) => A.role === 'bulb' ? ['meridians', 'shells', 'scales', 'shells', 'plain'][Math.floor(hash(1, 7, sp.seed) * 5)] : A.role === 'corm' ? 'rings' : A.role === 'tuber' ? 'eyes' : A.role === 'pod' ? ['meridians', 'shells', 'eyes', 'plain'][Math.floor(hash(1, 8, sp.seed) * 4)] : null;

  // which places have turned: 1 rotten, 2 burnt. From the tip upward, with a wavering, dithered end
  function sick(A, S, x, y, u, px) {
    const { wet, rich, seed, patch, creep } = AIL, more = AIL.tail.get(A.id) || 0, left = (S.len - u) / px + more, len = Math.max(S.len / px, AIL.whole.get(A.id) || 0), wave = (noise(x / px / 4 + 5, y / px / 4 + 5, seed) - 0.5), at = LR.SCREENS.dither, far = (z, soft) => at.t[Math.round(clamp((z - left) / soft + 0.5) * LEVELS) * at.n * at.n + (y % at.n) * at.n + x % at.n];
    if (rich && !A.swell && A.role === 'root') { const z = rich * (creep ? clamp(len * 0.55, 3, 20) : clamp(len * 0.3, 2.5, 8)); if (far(z + wave * 3 * rich, 2)) return 2; }
    if (patch && A.role !== 'crown') { const v = noise(x / px / 5.5 + 11, y / px / 5.5 + 11, seed + 3) * 0.75 + noise(x / px / 2.2 + 40, y / px / 2.2, seed + 4) * 0.25, lim = mix(0.8, 0.46, patch); if (at.t[Math.round(clamp((v - lim) / 0.07 + 0.5) * LEVELS) * at.n * at.n + (y % at.n) * at.n + x % at.n]) return 1; }      // dark patches anywhere on it, spreading (signs-draft.js)
    if (wet && A.role !== 'crown') { const z = wet * (A.swell ? 0.45 : 0.6) * len + 2 * wet; if (far(z * (1 + wave * 0.9), Math.max(3, z * 0.35))) return 1; } return 0;
  }

  // ---------------------------------------------------------------- painting
  // o: { l, sp, fuse: [x, y, r] | null, kin: owners it may touch without a gap, soil: soil row, air: pixels over which the stem's colours fade out, stemDark }
  function paint(S, W, H, n, A, o) {
    const { U, C, Q, SI, stamp, list, cur } = M.get(), { l, sp, fuse, soil, air, stemDark } = o, body = BODY[A.role], skin = skinOf(A, sp), marks = A.role === 'neck' || A.role === 'crown' || body && A.role !== 'rhizome' && A.role !== 'pod' ? 'none' : sp.marks, p = clamp(S.R * mix(0.9, 1.8, sp.k), 7, 24), back = A.layer < 0.35, W1 = W - 1, H1 = H - 1, coat = body ? 0 : mix(0.2, -0.12, clamp(A.layer)), under = clamp((sp.coat + (o.deep || 0)) * (body ? 0.75 : 1) + (body ? 0 : mix(0.16, -0.16, clamp(A.layer)) + (hash(A.id, 9, sp.seed) - 0.5) * 0.14), 0, 0.9) * (sp.coat + (o.deep || 0) > 0.01 ? 1 : 0),
      thin = back || under > 0 && (A.fine || A.order > 0 ? under > 0.3 : hash(A.id, 10, sp.seed) < under);      // a fine root is one solid colour, so it takes the coat whole or not at all; a twig is never brighter than what it grows from
    const lm = { seed: l.seed, cover: sp.n, k: sp.k, n: sp.n, hand: sp.hand, ribs: l.ribs, period: sp.period }, PF = M.PAINT[marks];
    for (let k = 0; k < n; k++) {
      const O = list[k], y = O / W | 0, x = O - y * W, i = SI[O], hw = S.hw[i], u = U[O], c = C[O], q = Q[O], c2 = c * Math.sqrt(1 - q * q), nz = Math.sqrt(Math.max(0, 1 - q * q - c2 * c2)), phi = Math.asin(clamp(c, -0.985, 0.985)), inAir = y < soil; if (inAir && !A.sky) continue;
      let g = 1; if (fuse && (tone[O] < GAP || o.sink)) g = ease((Math.hypot(x - fuse[0], y - fuse[1]) / fuse[2] - 0.45) / 0.55);
      soft[O] = o.sink && g < 1 && hash(x, y, 3) > g ? 1 : 0;      // out of a trunk drawn before: it comes through dot by dot
      // light from the top left
      const lum = clamp(0.1 + 0.62 * (q * S.lt[i] + c2 * S.ln[i]) + 0.52 * nz); let d = (1 - lum) * sp.shade * clamp((hw - 0.9) / 3);
      if (hw < 1.4) d = inAir || thin ? 1 : 0; else if (!inAir || hw > 2) d = clamp(coat > 0 ? d + (1 - d) * coat : d * (1 + coat));
      if (hw > 1.7) d = Math.max(d, groove(l, u - hw * 0.35 * c * c, phi, hw) * mix(0.5, 1, clamp((hw - 1.7) / 3)));
      let z = 9; if (body && skin && skin !== 'plain') z = hw > 3 && (A.role !== 'tuber' || hw > S.R * 0.55) ? SKIN[skin](u, c, phi, hw, S, lm) : 9;
      if (marks !== 'none' && hw > 2.4) { z = Math.min(z, wrap[marks] ? wrap[marks](u, c, phi, hw, p, lm) : PF(u + 60, phi * hw + 60, Math.max(marks === 'maze' ? 7 : 6, p), lm, l.seed)); z += Math.max(0, 4.5 - hw) * 0.25; }
      if (z <= 0) d = 1;
      const f = inAir ? (air ? clamp((soil - y) / air) : 0) : o.reach ? clamp(1 - (o.up ? Math.max(0, y - soil) : o.from + u) / o.reach) : 0; const wood = d; if (!inAir && hw >= 1.4) d += (1 - d) * under * Math.min(clamp((y - soil + 2) / 10), 1 - f);      // the soil coat sets in just below the ground line
      const over = tone[O] < GAP; if (g < 1 && over) d = mix(bare[O], d, g);
      // the edge: all round in the air, only on the shadow side in the soil
      const r = x < W1 && stamp[O + 1] !== cur, b = y < H1 && stamp[O + W] !== cur, L = x > 0 && stamp[O - 1] !== cur, T = y > 0 && stamp[O - W] !== cur, rim = g >= 0.8 && (r || b || L || T);
      if (rim) for (const E of [O - 1, O + 1, O - W, O + W]) if (E >= 0 && E < size && stamp[E] !== cur && tone[E] < GAP && (o.up || !o.necks.has(owner[E])) && !(fuse && Math.hypot(E % W - fuse[0], (E / W | 0) - fuse[1]) < fuse[2])) { if (inAir) { tone[E] = tone2[E] = LEVELS; } else tone[E] = GAP; }
      const line = rim && (inAir ? hw >= 1.4 : hw >= 2.2 && (r || b));
      bare[O] = d; owner[O] = A.id; ill[O] = AIL && !inAir && A.role !== 'neck' ? sick(A, S, x, y, u, o.px) : 0; const lv = line ? LEVELS : Math.round(d * LEVELS); tone[O] = lv; fade[O] = Math.round(f * LEVELS);
      if (!inAir) tone2[O] = hw < 1.4 ? 0 : stemDark ? Math.round(clamp(mix(0.9, 1, o.seen) - lum * mix(0.85, 0.3, o.seen)) * LEVELS) : Math.round(wood * LEVELS);      // wood can be almost as dark as the soil: down here it shows more of its lighter colour (the less its dark one can be seen, the more) and no edge
      else tone2[O] = line ? LEVELS : stemDark ? Math.round(clamp(1 - lum * 0.75 * clamp((hw - 1.2) / 3)) * LEVELS) : lv;
    }
  }
  function ball(W, H, x, y, r, id, soil, dark, f) {      // a nodule: a small lit ball
    for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) { if (i < 0 || j < soil || i >= W || j >= H) continue; const dx = (i + 0.5 - x) / r, dy = (j + 0.5 - y) / r, e = dx * dx + dy * dy, O = j * W + i; if (e > 1) { if (e < (1 + 1.3 / r) ** 2 && tone[O] < GAP) tone[O] = LEVELS; continue; } tone[O] = Math.round(clamp(0.55 + 0.6 * (dx * 0.6 + dy * 0.8) - (1 - e) * 0.35 + dark) * LEVELS); tone2[O] = tone[O]; bare[O] = 0; owner[O] = id; fade[O] = Math.round(f * LEVELS); }
  }
  // fine hairs: single lines of pixels standing out from the root, behind it
  function hairs(S, W, H, A, sp, soil, brush, fadeAt) {
    const R = S.pts, gap = brush ? 1 : 2, own = AIL && AIL.sound.get(A.id) * AIL.px, step = own ? own / Math.max(3, Math.ceil(own / 1.4)) : 0, count = step ? Math.floor(S.len / step + 1e-6) + 1 : R.length, now = S.len / (R.length - 1);      // step: in troubled soil every hair keeps its place on the root, however long that is now
    const place = i => { const f = Math.min(R.length - 1.001, i * step / now), j = Math.floor(f + 1e-6), v = Math.max(0, f - j), a = R[j], b = R[Math.min(R.length - 1, j + 1)]; return v < 1e-4 ? a : { x: mix(a.x, b.x, v), y: mix(a.y, b.y, v), a: mix(a.a, b.a, v), u: mix(a.u, b.u, v), hl: mix(a.hl, b.hl, v), hr: mix(a.hr, b.hr, v) }; };
    for (let i = 3; i < count - 2; i += gap) {
      const m = step ? place(i) : R[i]; let len = 0; if (brush) { const p = 80 + sp.k * 60, f = fr(m.u / p + hash(A.id, 5, sp.seed)), w = 0.2 + sp.n * 0.1; if (f < w) len = (4 + 5 * sp.period) * Math.pow(Math.sin(PI * f / w), 0.6) * (0.8 + 0.4 * hash(i, 7, A.id)); } else if (m.u > S.len * 0.3 && m.u < S.len - 5) len = 2 + 4 * hash(i, 6, A.id);
      if (len < 1) continue; for (const s of [-1, 1]) { const w = s > 0 ? m.hl : m.hr, a = PI / 2 - m.a, nx = -Math.sin(a) * s + Math.cos(a) * 0.35, ny = Math.cos(a) * s + Math.sin(a) * 0.35; for (let k = 0; k <= len; k++) { const X = Math.floor(m.x + nx * (w + k)), Y = Math.floor(m.y + ny * (w + k)); if (X < 0 || X >= W || Y < soil + 2 || Y >= H) continue; const O = Y * W + X; if (tone[O] === NONE) { tone[O] = LEVELS; tone2[O] = 0; bare[O] = 1; owner[O] = A.id; fade[O] = Math.round(fadeAt(m.u) * LEVELS); } } }
    }
  }

  // bake() works out every pixel once: { n, at, col, soft }; put() copies them onto a picture. soft: only where nothing is drawn yet, so a root comes out of its stem dot by dot
  // sys: from RootGen.grow; c: the root colours; stem: { c: the stem's colour pair, ground } for the parts above the soil; sink: parentless roots in the air come out of something already drawn
  // clock: the roots' own time (RootPlan), for all but those tied to a stem (real)
  const draw = (out, W, H, sys, c, stem, t, px) => put(out, bake(W, H, sys, c, stem, t, px));
  function put(out, b, tint) {      // tint: a colour to the colour of a weak plant
    if (tint) { const m = new Map(); for (let k = 0; k < b.n; k++) if (!b.soft[k] || out[b.at[k]] === 0xffffffff) { const c = b.col[k]; let q = m.get(c); if (q === undefined) m.set(c, q = tint(c)); out[b.at[k]] = q; } return; }
    for (let k = 0; k < b.n; k++) if (!b.soft[k] || out[b.at[k]] === 0xffffffff) out[b.at[k]] = b.col[k];
  }
  function bake(W, H, sys, c, stem, now, px, clock = now, care = null, ail = null) {
    CARE = care; AIL = ail && { ...ail, px, kids: new Set(sys.axes.map(A => A.parent)) }; if (AIL) Object.assign(AIL, plan(sys, now, clock)); const tips = ail ? [] : null; const gone = new Map();
    const moved = new Map(), necks = new Set(); for (const A of sys.axes) if (A.role === 'neck') necks.add(A.id);      // a neck runs on into its roots: no gap of soil between them
    room(W * H); const sp = sys.spec, soil = Math.round(sys.ground * px), balls = new Map(); for (const b of sys.balls) { if (!balls.has(b.axis)) balls.set(b.axis, []); balls.get(b.axis).push(b); }
    // under: does it hang from the stem below the ground? (roots that come down through the air have changed colour by then)
    const reach = stem ? sp.fade * px : 0, under = A => { while (A.parent) A = sys.by.get(A.parent); return A.pts[0].y >= sys.ground - 2; }, fadeAt = (A, u) => reach && under(A) ? clamp(1 - (A.from * px + u) / reach) : 0;
    for (const A of sys.axes) {
      if (care && missing(A, sys.by, gone) || ail && A.role === 'root' && !(AIL.len.get(A.id) > 0)) continue;
      const l = A.look && A.look.px === px ? A.look : (A.look = Object.assign(reliefOf(A, sp, px), { px })), t = A.real ? now : clock, D0 = carried(A, sys.by, t, moved), S = strip(A, l, sp, t, px, D0, sys.by, soil); if (!S) continue; if (tips && A.role === 'root' && !AIL.tail.has(A.id)) { const e = S.pts[S.pts.length - 1]; if (e.y > soil + 5 * px) tips.push({ x: e.x, y: e.y, id: A.id, r: A.r }); } const p = A.parent && sys.by.get(A.parent), o = S.pts[0], high = !A.parent && A.pts[0].y < sys.ground - 2 && !A.swell;
      const fuse = p ? [o.x, o.y, Math.max(o.hl, o.hr) + Math.min(9, p.r * px * 0.8) + 2] : A.fuse || high ? [o.x, o.y, Math.max(o.hl, o.hr) * 1.6 + 3] : A.role === 'root' && !A.sky ? [o.x, o.y, Math.max(o.hl, o.hr) + 4] : null;
      if (A.role === 'root' && (sp.trim === 'hairs' && !A.fine || sp.trim === 'brush' && (!A.fine || A.len > 11))) hairs(S, W, H, A, sp, soil, sp.trim === 'brush', u => fadeAt(A, u));
      paint(S, W, H, M.raster(S, W, H), A, { l, sp, px, fuse, soil, from: A.from * px, up: A.role === 'neck', necks, reach: under(A) ? reach * (A.organ ? 0.7 : 1) : 0, deep: api.deep, air: A.sky && A.start < sys.ground - 2 ? (sys.ground - A.start) * px * 0.7 : 0, stemDark: stem && stem.ground === 'dark', seen: stem && stem.c.D ? clamp((stem.c.D[0] - 0.25) / 0.2) : 0, sink: high && !A.fuse });
      for (const b of balls.get(A.id) || []) { const k = ease((t - b.birth) / 0.15); if (care && b.u > A.len * share(A, t) + 0.01 || ail && AIL.len.has(A.id) && b.u > AIL.len.get(A.id)) continue; if (b.r * px * k > 0.5) ball(W, H, (b.x + D0[0]) * px, (b.y + D0[1]) * px, b.r * px * k, A.id, soil + 2, clamp(sp.coat + api.deep) * 0.5, fadeAt(A, b.u * px)); }
    }
    const { n, t: lut } = LR.SCREENS.dither, nn = n * n, ink = [LR.ink(c.light), LR.ink(c.dark)], wood = stem ? [LR.ink(stem.c.light), LR.ink(stem.c.dark)] : ink;
    let k = 0; for (let o = 0; o < size; o++) if (tone[o] < GAP) k++; const b = { n: k, at: new Int32Array(k), col: new Uint32Array(k), soft: new Uint8Array(k), tips }; k = 0;
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) { const q = tone[o]; if (q >= GAP) continue; const at = y % n * n + x % n, own = !fade[o] || !lut[fade[o] * nn + (y + 1) % n * n + (x + 2) % n]; b.at[k] = o; b.soft[k] = soft[o]; b.col[k++] = ill[o] ? ail.inks[ill[o] - 1][lut[q * nn + at]] : own ? ink[lut[q * nn + at]] : wood[lut[tone2[o] * nn + at]]; }
    AIL = null; return b;
  }

  // buttress fins on a plant's own trunk, painted in its bark while the stems are drawn (StemRender.draw calls this right after the trunk). F: { list, x, w, at: how far the trunk leans at a height }
  function fins(F, W, H, l, seed, t, px, coat) {
    const G = GROUND, soil = Math.round(G * px), k = ease(t * 1.25 - 0.2); if (k <= 0.05) return;
    for (const f of F.list) {
      const S = M.strip(), hh = f.h * k, re = mix(F.w * 0.6, f.reach, k); let u = 0, last = null; for (let i = 0; i <= 40; i++) { const s = i / 40, y = G - hh * (1 - s) + 1, rx = mix(F.w * 0.35 * f.k, re, Math.pow(s, f.curl)) + Math.sin(s * 5) * f.wave * s * (1 - s), th = mix(0.5, 2.2, s), inn = Math.max(1.2, rx * (f.k < 0.3 ? 0.6 : 0.95)), x = F.x + F.at(y) + f.s * rx; if (last) u += Math.hypot(x - last[0], y - last[1]) * px; last = [x, y]; M.cut(S, x * px, y * px, PI / 2, (f.s > 0 ? inn : th) * px, (f.s > 0 ? th : inn) * px, u, 0, 0.5); }
      S.len = u; S.R = Math.max(...S.hw); S.w0 = S.hw[0]; S.nodes = [0, u / 2, u]; S.dry = F.dry; const c = f.cache || (f.cache = {}); if (c.k !== px) { c.k = px; c.tex = null; } S.full = u * 1.3 / k; M.paint(S, W, H, M.raster(S, W, H), { l, seed: seed + f.id, coat: coat + (f.back - 0.5) * -0.2, id: 30000 + f.id, order: 0, cache: c, soil, fuse: [[(F.x + F.at(G - hh)) * px, (G - hh) * px, 9 + f.h * 0.5]] });
    }
  }

  // ---------------------------------------------------------------- the woody parts a page needs around roots that live above the soil: a trunk, a branch, and buttress fins
  function wood(out, W, H, sys, look, t, px) {
    const h = sys.hub; if (!h || h.top) return; const l = look[look.main], seed = look.seed, G = sys.ground, soil = Math.round(G * px); M.room(W * H); const cache = [{}, {}];
    const run = (pts, o) => { const S = M.strip(); let u = 0; pts.forEach((p, i) => { if (i) u += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) * px; M.cut(S, p.x * px, p.y * px, p.a, p.l * px, p.r * px, u, 0, 0.5); }); S.len = u; S.R = Math.max(...S.hw); S.w0 = S.hw[0]; S.nodes = [0, u / 2, u]; M.paint(S, W, H, M.raster(S, W, H), { l, seed: seed + o.id, coat: o.coat || 0, id: o.id, order: 0, cache: o.cache || {}, soil: o.soil || 0, fuse: o.fuse || [] }); };
    const k = ease(t * 3), col = (x, y0, y1, w0, w1, bend, cut) => Array.from({ length: 41 }, (_, i) => { const s = i / 40; return { x: x + bend * Math.sin(PI * s) * 0.6, y: mix(y0, mix(y0, y1, k), s), a: -PI / 2, l: mix(w0, w1, s) * k, r: mix(w0, w1, s) * k }; });
    if (h.branch) { const L = h.branch, x0 = h.x; run(Array.from({ length: 81 }, (_, i) => { const s = i / 40 - 1; return { x: x0 + s * L * 1.06 * k, y: h.y + 5 * s * s + Math.sin(s * 5) * 1.2, a: 0, l: mix(3.6, 1.6, Math.abs(s)), r: mix(3.6, 1.6, Math.abs(s)) }; }), { id: 2 }); return M.print(out, W, H, look); }
    if (h.fins) {
      run(col(h.x, G + 2, 1, h.w * 1.25, h.w * 0.85, 0, true), { id: 1, soil });
      for (const f of h.fins) { const p = [], hh = f.h * ease(t * 1.6), re = mix(h.w, f.reach, ease(t * 1.6)); for (let i = 0; i <= 40; i++) { const s = i / 40, rx = mix(h.w * 0.35 * f.k, re, Math.pow(s, f.curl)) + Math.sin(s * 5) * f.wave * s * (1 - s), th = mix(0.5, 2.2, s), inn = Math.max(1.2, rx * (f.k < 0.3 ? 0.6 : 0.95)); p.push({ x: h.x + f.s * rx, y: G - hh * (1 - s) + 1, a: PI / 2, l: f.s > 0 ? inn : th, r: f.s > 0 ? th : inn }); } const top = p[0]; run(p, { id: f.id, soil, coat: (f.back - 0.5) * -0.2, fuse: [[top.x * px, top.y * px, 9 + f.h * 0.5]] }); }
    } else run(col(h.x, h.y1, 1, h.w, h.w * 0.8, 0).map((p, i) => { const q = Math.min(1, 0.12 + Math.pow(i / 14, 0.7)); return { ...p, l: p.l * q, r: p.r * q }; }), { id: 1 });      // it narrows to a point where the lowest roots take over
    M.print(out, W, H, look);
  }
  const api = { draw, bake, put, wood, fins, deep: 0 };      // deep: added to every plant's soil coat, for trying amounts
  return api;
})();
if (typeof module !== 'undefined') module.exports = RootRender;
