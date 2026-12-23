// Life: how strong a plant is, how it fades, dries and dies, and how it recovers (docs/plant_generation.md, "How a plant dies").
// Care (care.js) decides how well a plant grows; Life decides whether it lives. Every slider does some harm; only when they add up to more than LIMIT does
// the plant lose strength, slowly. Bad care alone never touches this: a plant can live poorly forever.
//   make():                  a new life, at full strength;  danger(d, t, tol): the harm of all sliders together, at moment t of the diary d
//   times(gen, seed):        how long this plant takes in the real world, in days: grow (from seed to grown, in a pot, with perfect care), fruit (from flower to ripe), fade (to die with the worst care)
//   step(own, sum, dt, ps):  time passes; dt: in fade times;  pace(life, sum): how fast it grows, 0..1;  stage(life), left(life, sum) (in fade times): for the player
//   bind(own, plan, life):   which parts dry when → own.life (PlantView.create);  dryAt, along: how dry a stem is at a place, 0..1
// What dries comes back when the plant recovers, except the branches marked as scars: they stay dry for good.
'use strict';
const Life = (() => {
  const LIMIT = 2.5, MOST = 5, BACK = 0.8, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const make = () => ({ s: 1, dead: false, low: {}, cap: {}, fallen: new Set() });      // low: the weakest each branch has been; cap: pieces that stopped growing because their branch dried; fallen: fruit it lost

  // Where the plant is picky the harm goes on past the worst marks: 1 at twice its tolerance, 3 at four times. So one extreme there is enough to kill.
  function harm(key, x, tol) { const h = Math.abs(Care.harm(key, x, tol)), far = Math.abs(x) / Care.edge('narrow'); return key !== 'soil' && tol === 'narrow' && far > 2 ? Math.min(3, far - 1) : h; }
  const danger = (d, t, tol) => Math.min(MOST, Object.keys(Care.KEYS).reduce((q, k) => q + harm(k, Care.at(d, k, t), tol[k]), 0));
  const speed = sum => (LIMIT - sum) / LIMIT / (sum > LIMIT ? 1 : BACK);      // strength per fade time
  // Real plants, as big as they get in a pot. Death is hard to bring about, but then it goes about as fast as real neglect.
  const DAYS = { herb: { grow: 90, fruit: 35, fade: 21 }, geophyte: { grow: 120, fruit: 35, fade: 42 }, climber: { grow: 180, fruit: 45, fade: 28 }, succulent: { grow: 540, fruit: 60, fade: 120 }, woody: { grow: 1100, fruit: 100, fade: 60 } };
  const SIZE = { tiny: 0.5, small: 0.75, medium: 1, large: 1.35, huge: 1.9 };
  function times(gen, seed) { const d = DAYS[gen.type], own = k => 0.88 + 0.24 * (h32(seed + ':time:' + k) % 1000) / 1000, z = SIZE[gen.P.size] ?? 1; return { grow: d.grow * z * own('grow'), fruit: d.fruit * own('fruit'), fade: d.fade * Math.sqrt(z) * own('fade') }; }
  // Every bit of harm slows it down, to half speed at the line; a weak plant stops
  const pace = (life, sum) => (1 - 0.5 * Math.min(1, sum / LIMIT)) * (life ? rate(life) : 1);
  const rate = life => life.dead ? 0 : clamp((life.s - 0.85) / 0.13);
  const left = (life, sum) => life.dead ? 0 : sum > LIMIT ? life.s / -speed(sum) : (1 - life.s) / Math.max(1e-6, speed(sum));      // fade times until it is dead, or well again
  const stage = life => life.dead ? 'dead' : life.s >= 0.995 ? 'strong' : life.s >= 0.6 ? 'fading' : life.s >= 0.25 ? 'dying back' : 'last reserve';

  function bind(own, plan, life) {
    const { segs } = own, n = segs.length, L = { life, scar: new Map(), T: new Map(), a: new Float32Array(n), b: new Float32Array(n), hash: k => (h32(own.seed + ':life:' + k) % 100000) / 100000 }, axes = new Map(), up = new Map(), K = own.care;
    segs.forEach((s, i) => { if (s.stub) return; if (!axes.has(s.axis)) { axes.set(s.axis, []); up.set(s.axis, s.parent < 0 ? null : segs[s.parent].axis); } axes.get(s.axis).push(i); });
    // the main stems, what carries them on and what others stand on always revive; so does the way to at least one branch with leaves
    const main = new Map(), spare = new Set(); for (const [a, ids] of axes) { const s = segs[ids[0]]; main.set(a, up.get(a) === null || (s.goesOn || K && K.keep[ids[0]]) && main.get(up.get(a)) !== false); }
    const leafy = [...new Set(plan.leaves.map(l => segs[l.seg].axis))].filter(a => axes.has(a)); if (!leafy.some(a => main.get(a)) && leafy.length) for (let a = leafy.reduce((q, z) => L.hash('keep' + z) < L.hash('keep' + q) ? z : q); a != null; a = up.get(a)) spare.add(a);
    const far = new Float32Array(n); let most = 1; segs.forEach((s, i) => { far[i] = (s.parent < 0 ? 0 : far[s.parent]) + (s.stub ? 0 : s.len); if (main.get(s.axis)) most = Math.max(most, far[i]); });
    for (const [a, ids] of axes) {
      const u = up.get(a); if (main.get(a)) { L.scar.set(a, false); for (const i of ids) { L.b[i] = 0.05 + 0.2 * far[i] / most; L.a[i] = 0.05 + 0.2 * Math.max(0, far[i] - segs[i].len) / most; } continue; }
      const T = clamp(Math.max(mix(0.35, 0.58, L.hash('dry' + a)), main.get(u) ? 0 : (L.T.get(u) || 0) + 0.1), 0, 0.85); L.T.set(a, T); L.scar.set(a, !spare.has(a) && (L.scar.get(u) || L.hash('scar' + a) < 0.6));
      const all = ids.reduce((q, i) => q + segs[i].len, 0) || 1; let v = 0; for (const i of ids) { L.a[i] = T - 0.1 * (1 - v / all); v += segs[i].len; L.b[i] = T - 0.1 * (1 - v / all); }      // from the tip inward; its own twigs before it
    }
    L.full = Float64Array.from(segs, s => s.len); L.basal = ['rosette', 'tuft', 'bulb', 'leaf rosette'].includes(own.P.form); return own.life = L;
  }
  const level = (L, axis) => L.scar.get(axis) ? Math.min(L.life.low[axis] ?? 1, 1) : L.life.s;
  // v: 0 where the piece starts, 1 at its end
  const dryAt = (own, i, v = 1) => { const L = own.life; if (!L) return 0; const s = own.segs[i], j = s.stub && s.parent >= 0 ? s.parent : i; return ease((mix(L.a[j], L.b[j], s.stub ? 1 : v) - level(L, own.segs[j].axis)) / 0.05); };
  // the same every 4 pixels along a stem, for StemRender; null where nothing is dry
  function along(own, ps, ids, S, px) {
    const L = own.life; if (!L) return null; const lv = level(L, own.segs[ids[0]].axis); if (ids.every(i => L.b[i] <= lv && L.a[i] <= lv)) return null;
    const out = new Float32Array(Math.ceil((S.len + S.R * 2) / 4) + 3); let u = 0, k = 0, last = 0; for (const i of ids) { if (ps.g[i] <= 0) break; const len = Math.max(0.01, own.segs[i].len * ps.g[i] * px), u0 = u; u += len; for (; k < out.length && k * 4 < u; k++) out[k] = dryAt(own, i, (k * 4 - u0) / len); last = dryAt(own, i, 1); } out.fill(last, k); return out;
  }

  function step(own, sum, dt, ps) {
    const L = own.life, { life } = L; if (life.dead || !(dt > 0)) return; const s = life.s; life.s = clamp(s + speed(sum) * dt); if (life.s <= 0) life.dead = true; if (life.s >= 1 && s >= 1) return;
    own.segs.forEach((p, i) => { if (p.stub || !L.scar.get(p.axis)) return; if (ps.g[i] > 0) life.low[p.axis] = Math.min(life.low[p.axis] ?? 1, life.s); if (life.low[p.axis] !== undefined && life.cap[i] === undefined && dryAt(own, i, 1) > 0.5 && ps.g[i] < 1) life.cap[i] = ps.g[i]; });
  }
  // a dried tip never grows again (stem-engine asks)
  const hold = (L, g) => { for (const i in L.life.cap) g[i] = Math.min(g[i], L.life.cap[i]); };

  // ---- colours, as canvas numbers. dull: the whole plant loses its colour as it weakens; dry: dead parts, grey and brown
  const DARK = [79, 70, 60], LIGHT = [198, 186, 166], blend = (c, to, k) => { const q = [c & 255, c >> 8 & 255, c >> 16 & 255].map((x, i) => Math.round(mix(x, to[i], k))); return (255 << 24 | q[2] << 16 | q[1] << 8 | q[0]) >>> 0; };
  const dull = (c, s) => { if (s >= 1) return c; const g = 0.3 * (c & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c >> 16 & 255); return blend(c, [g, g, g], 0.6 * (1 - s)); };
  const dry = (c, k, dark) => k <= 0 ? c : blend(c, dark ? DARK : LIGHT, 0.85 * k);
  return { LIMIT, MOST, DAYS, SIZE, times, pace, make, danger, speed, rate, left, stage, bind, step, hold, dryAt, along, dull, dry, ease };
})();
if (typeof module !== 'undefined') module.exports = Life;
