// Case: one plant in one case. Turns what the player sets (24 °C, 60 % light) into care (how far that is from what this plant wants), and lets time pass.
// The page keeps the state; nothing here draws. Times are hours of the case, 24 to a day. How long such a day really takes is up to the page. Within it a plant lives SPEED times faster than in the real world (Life.times).
// Only weakening and recovering take FADE times longer than that: a player who looks in once a day of the case has to see it coming and have time to act.
//   plant(seed):           everything a plant is made of, ready for PlantView.create → p (p.plan, p.flower, p.fplan, p.uplan, p.days, p.wants, p.origin)
//   wants(gen, seed):      the exact best value of every knob for this plant;  off(key, value, want, tol): how far off a value is, as Care wants it: -1 .. 1, 0 inside its comfort zone
//   origin(wants, seed):   what is known about the planet it comes from: { temp: [coldest, warmest], °C; star: how bright its star is, in Suns (L☉); far: its distance from the star, AU }
//   make(set, hand):       a new case;  sow(c, seed, id): plants a seed in it;  live(c, p, v, hours, onDay): time passes (v: its PlantView, onDay: called at the end of every day)
//   grown(q, p, v): is it finished: grown, and its fruit ripe if it bears any
//   trouble(c, p, hours): how far each problem shows on the plant, c.plant.signs (drawn by Signs)
//   note(c, key, from, to): a knob was turned: into the diary;  pack / unpack: a plant's record for saving;  snap / unsnap: a whole case as it is now, for the replay
//   week(): from now on every plant, whatever its type, lives about as long as a herb: a few days of the case, and the soil dries faster (the slow test, prototype/slow)
// c.set: the knobs. c.air: what it is really like in the case. It follows the knobs over some hours, or a player could sweep a knob and watch the leaves for the answer.
// c.hand: watered by hand: no water knob, the soil dries by itself.
'use strict';
const Case = (() => {
  const SPEED = 15, FADE = 3, RESERVE = 0.25, COMFORT = 0.4, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, G = PlantGen;
  // from: the middle of the lowest level; band: the distance between two levels; slow: hours in which the case makes up about two thirds of the way
  const KNOBS = {
    temp: { name: 'Temperature', unit: ' °C', min: 0, max: 40, from: 5, band: 5, start: 20, slow: 3 }, light: { name: 'Light', unit: ' %', min: 0, max: 100, from: 12.5, band: 25, start: 50, slow: 0.5 },
    hum: { name: 'Humidity', unit: ' %', min: 0, max: 100, from: 12.5, band: 25, start: 50, slow: 3 }, water: { name: 'Water', unit: ' %', min: 0, max: 100, from: 10, band: 20, start: 50, slow: 6 },
    soil: { name: 'Soil', min: 0, max: 4, start: 2 },
  };
  const show = (k, x) => k === 'soil' ? G.LV.soil[x] : Math.round(x) + KNOBS[k].unit, SOAKED = ['bone dry', 'dry', 'damp', 'moist', 'soaked'], feel = wet => SOAKED[clamp(Math.floor(wet / 20), 0, 4)];

  // ---- what a plant wants
  function wants(gen, seed) {
    const w = {}; for (const [k, q] of Object.entries(KNOBS)) { const level = G.LV[k].indexOf(gen.habitat[k]); w[k] = k === 'soil' ? level : Math.round(q.from + q.band * (level + 0.5 * ((h32(seed + ':want:' + k) % 1000) / 1000 - 0.5))); } return w;
  }
  // Until there are planets, each plant gets one that fits it. Later the planet comes first and shapes its plants.
  // Temperature: a range, GAP degrees wide: widest on mild planets, tight on very cold and very hot ones. The plant wants something in the middle part of it (HOME), so a wide range tells less.
  // Light: near what the plant wants, up to one level away. It is not told, only what it follows from: EARTH × star / far². Our Sun at 1 AU is the middle of the knob.
  const EARTH = 50, STAR = [0.3, 3], GAP = [10, 30], HOME = 0.7, MILD = 20, cents = x => Math.round(x * 100) / 100;
  function origin(w, seed) {
    const r = k => (h32(seed + ':origin:' + k) % 2001) / 2000, light = clamp(w.light + KNOBS.light.band * (2 * r('light') - 1), 5, 100), star = cents(STAR[0] * Math.pow(STAR[1] / STAR[0], r('star')));
    const extreme = clamp(Math.abs(w.temp - MILD) / 15), most = mix(GAP[1], GAP[0], extreme), gap = Math.round(mix(GAP[0], most, 0.5 + 0.5 * r('gap'))), low = Math.round(w.temp + HOME * gap / 2 * (2 * r('temp') - 1) - gap / 2);
    return { temp: [low, low + gap], star, far: cents(Math.sqrt(EARTH * star / light)) };
  }
  // Near the best value everything is perfect; from there it rises to the edge of the plant's tolerance, and past that it is Care's own scale. A soil is half as wrong as it gets one step away.
  function off(k, value, want, tol) {
    if (k === 'soil') return clamp((value - want) / 2, -1, 1); const T = Care.edge(tol) * Care.REACH, d = Math.abs(value - want) / KNOBS[k].band, free = COMFORT * T, x = d <= free ? 0 : d < T ? T * (d - free) / (T - free) : d;
    return Math.sign(value - want) * Math.min(1, x / Care.REACH);
  }
  let short = false; const week = () => { short = true; };
  const span = (d, seed) => { const r = k => (h32(seed + ':week:' + k) % 1001) / 1000; return { grow: SPEED * mix(3.2, 4.4, r('grow')), fruit: SPEED * mix(0.8, 1.1, r('fruit')), fade: Math.min(d.fade, Life.DAYS.herb.fade) }; };
  function plant(seed) {
    const g = LeafPlan.prepare(G.generate(seed, { weird: 0.3 })), p = PlantView.make({ ...g, seed, P: { ...g.P } }, seed); p.plan = LeafPlan.plan(p, p.gen, p.lg, {});
    const f = p.flower = FlowerPlan.flower(p, 0); p.fplan = FlowerPlan.roll(p, { hold: f.view === 'side' ? f.hold : 'front' }); p.uplan = FruitPlan.roll(p, p.fplan, FruitPlan.fruit(p, 0), {}); p.days = Life.times(p.gen, seed); if (short) p.days = span(p.days, seed); p.wants = wants(p.gen, seed); p.origin = origin(p.wants, seed); return p;
  }

  // ---- the case
  const starting = () => Object.fromEntries(Object.entries(KNOBS).map(([k, q]) => [k, q.start]));
  const make = hand => { const set = starting(); return { hand: !!hand, set, air: { ...set }, plant: null }; };
  const page = (c, day) => ({ day, set: { ...c.set, ...(c.hand ? { water: null } : {}) }, turned: {}, poured: 0, note: '' });
  function sow(c, seed, id) { for (const k in c.set) if (!(c.hand && k === 'water')) c.air[k] = c.set[k]; c.plant = { id, seed, name: '', planted: Date.now(), hours: 0, t: 0, f: 0, life: Life.make(), care: Care.make(), log: [page(c, 1)] }; }
  const today = c => c.plant && c.plant.log[c.plant.log.length - 1];
  function note(c, k, from, to) { const e = today(c); if (!e || c.plant.life.dead) return; e.set[k] = to; e.turned[k] ??= from; if (e.turned[k] === to) delete e.turned[k]; }
  function pour(c, much) { c.air.water = clamp(c.air.water + much, 0, 100); const e = today(c); if (e && !c.plant.life.dead) e.poured += much; }
  function dry(c) { c.air.water = 0; const e = today(c); if (e && !c.plant.life.dead) e.dried = true; }      // all water out at once (only in the slow test)
  // Soil dries faster when it is wet, warm and in dry air: about 4 % a day. In the slow test QUICK times that, or a plant would be grown before too much water is gone
  const QUICK = 3, drying = a => (short ? QUICK : 1) * (2 + 0.04 * a.water) * clamp(1 + (a.temp - 20) / 40 - (a.hum - 50) / 125, 0.4, 1.8);

  function settle(c, h) {
    for (const [k, q] of Object.entries(KNOBS)) if (k === 'soil') c.air.soil = c.set.soil; else if (k === 'water' && c.hand) c.air.water = Math.max(0, c.air.water - drying(c.air) * h / 24); else c.air[k] = Math.abs(c.set[k] - c.air[k]) < 0.05 ? c.set[k] : c.air[k] + (c.set[k] - c.air[k]) * (1 - Math.exp(-h / q.slow));
  }
  // what the plant feels now, into its diary of care
  function sense(c, p) { const { care, t } = c.plant; for (const k in KNOBS) { const x = off(k, c.air[k], p.wants[k], p.gen.tol[k]), was = Care.at(care, k, t); if (x !== was && (Math.abs(x - was) > 0.01 || x === 0 || Math.abs(x) === 1)) Care.set(care, k, x, t); } }
  const harm = (c, p) => { const { care, t } = c.plant, sum = Life.danger(care, t, p.gen.tol); return t < RESERVE ? Math.min(sum, Life.LIMIT) : sum; };      // a seedling lives on what was in its seed

  // ---- signs of trouble: how far each problem shows on this plant, 0..1 (Signs decides with which signs). It follows what the plant feels: nothing in its comfort zone, about a third (EDGE) where its tolerance ends, 1 at twice that.
  // hours a problem needs to show fully, and to go again. After watering the leaves rise within one hour of the plant's life: 4 minutes of the case. What thirst has cracked or withered (parched) takes days, like burns and stains
  const SIGNS = { light: ['dark', 'bright'], water: ['dry', 'wet'], temp: ['cold', 'hot'], hum: ['dryair', 'damp'], soil: ['poor', 'rich'] }, EDGE = 0.35, AT = 2 / 7;
  const PACE = { dark: [16, 12], dry: [8, 1 / SPEED], cold: [8, 12], dryair: [12, 12], bright: [24, 60], hot: [16, 60], wet: [30, 40], damp: [48, 48], poor: [72, 72], rich: [60, 72] }, PARCHED = 40;
  function trouble(c, p, h) {
    const q = c.plant, S = q.signs ??= {}; for (const k in SIGNS) { const x = Care.harm(k, off(k, c.air[k], p.wants[k], p.gen.tol[k]), p.gen.tol[k]), a = Math.abs(x);
      SIGNS[k].forEach((id, i) => {      // from one mistake to its opposite: the old sign goes fast, and only then the new one comes
        const E = EDGE, wrong = i ? x > 0 : x < 0, goal = !wrong ? 0 : a <= AT ? E * a / AT : E + (1 - E) * (a - AT) / (1 - AT), now = S[id] || 0, other = S[SIGNS[k][1 - i]] || 0, [come, go] = PACE[id];
        S[id] = goal > now ? other > 0 ? now : Math.min(goal, now + h / come) : Math.max(goal, now - h * (x && !wrong ? 4 : 1) / go); }); }
    S.parched = Math.max(S.dry, (S.parched || 0) - h / PARCHED);
  }

  const rising = (c, p) => !!c.plant && !c.plant.life.dead && c.plant.signs?.dry > 0 && off('water', c.air.water, p.wants.water, p.gen.tol.water) >= 0;      // it was thirsty and has just been watered

  const grown = (q, p, v) => q.t >= 1 && (p.uplan.none || q.f >= 1 || !!(v && v.barren && v.barren()));

  function live(c, p, v, hours, onDay) {
    while (hours > 1e-9) {
      const q = c.plant; let h = Math.min(1, hours); if (q) h = Math.min(h, Math.max(1e-6, 24 - q.hours % 24)); hours -= h; settle(c, h); if (!q || q.life.dead) continue;
      sense(c, p); trouble(c, p, h); const sum = harm(c, p), days = h / 24 * SPEED; Life.step(v.p, sum, days / FADE / p.days.fade, v.ps); const day = Math.floor(q.hours / 24 + 1e-7); q.hours += h;
      if (!q.life.dead) { const go = days * Life.pace(q.life, sum); if (q.t < 1) q.t = Math.min(1, q.t + go / p.days.grow); else if (!p.uplan.none) q.f = Math.min(1, q.f + go / p.days.fruit); }
      const now = Math.floor(q.hours / 24 + 1e-7); if (now > day || q.life.dead) { today(c).wet = Math.round(c.air.water); if (onDay) onDay(c, today(c).day); if (q.life.dead) today(c).died = true; else q.log.push(page(c, now + 1)); }
    }
  }

  // ---- saving: the care diary as short numbers, runs of the same value as one
  const runs = a => { const out = []; for (const x of a) { const r = Math.round(x * 1000) / 1000, l = out[out.length - 1]; if (l && l[0] === r) l[1]++; else out.push([r, 1]); } return out; };
  const pack = q => q && ({ ...q, life: { ...q.life, fallen: [...q.life.fallen] }, care: Object.fromEntries(Object.keys(Care.KEYS).map(k => [k, runs(q.care[k])])) });
  function unpack(q) { if (!q) return null; const care = Care.make(); for (const k in Care.KEYS) { let i = 0; for (const [x, n] of q.care[k]) { care[k].fill(x, i, i + n); i += n; } } return { ...q, care, life: { ...q.life, fallen: new Set(q.life.fallen) } }; }
  const clone = x => JSON.parse(JSON.stringify(x)), snap = c => clone({ hand: c.hand, set: c.set, air: c.air, plant: c.plant && pack({ ...c.plant, log: c.plant.log.slice(-1) }) }), unsnap = s => { const c = clone(s); c.plant = unpack(c.plant); return c; };
  return { week, SPEED, KNOBS, SIGNS, show, feel, wants, origin, off, plant, make, sow, today, note, pour, dry, settle, sense, trouble, rising, harm, grown, live, pack, unpack, snap, unsnap };
})();
if (typeof module !== 'undefined') module.exports = Case;
