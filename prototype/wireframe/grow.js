// How the player's plants live: the rules of the slow test (../shared/case.js), on the wireframe's clock.
//   pass(c, to): the plant in case c lives until that moment. Returns 'done' or 'dead' when it stops growing, '' otherwise
//   pour(c, much): water by hand;  end(c): its letter and how well it was kept, 0..1;  keep(): the lives into S, for saving;  now(c): notes how the plant is at this moment, for a picture;  drop(c): the case is cleared;  clear(): a new game
// c keeps the settings (t, l, h, so) and what the pages show; what the plant feels and remembers is a case of Case, one per plant, made when first asked for.
Case.week(); // drying and fading as in the slow test
const Grow = (() => {
  const live = new Map(), FRUIT = .2; // FRUIT: the last part of the days goes into fruit, if the plant bears any
  function of(c) {
    let k = live.get(c.seed); if (k) return k; k = Case.make(true); set(k, c); k.air.water = c.wet;
    if (c.q) { k.air = { ...c.air }; k.plant = Case.unpack(c.q); } else Case.sow(k, c.key, c.seed); live.set(c.seed, k); return k;
  }
  const set = (k, c) => Object.assign(k.set, { temp: c.t, light: c.l, hum: c.h, soil: c.so });
  // What the species wants, and how long it takes with good care: as many days as it takes the other players, a little less so that it is grown before its last day ends
  function ready(c, p) {
    if (p.wants) return p; const q = spec(c.key), D = (q.days - .1) * Case.SPEED, a = p.uplan.none ? 1 : 1 - FRUIT, kin = p.kin || p;
    p.wants = Kinds.wants(c.key, q.planet.art, kin, q.planet.t); p.days = { grow: D * a, fruit: D * FRUIT, fade: Math.min(Life.times(kin.gen, c.key).fade, Life.DAYS.herb.fade) }; return p;
  }
  function pass(c, to) {
    const { p, v } = Real.plant(c), k = of(c), q = k.plant; ready(c, p);
    if (c.demo && !c.hours) { Object.assign(c, { t: p.wants.temp, l: p.wants.light, h: p.wants.hum, so: p.wants.soil }); Object.assign(c.days[0], newDay(c)); set(k, c); Object.assign(k.air, k.set, { water: p.wants.water }); }
    set(k, c);
    while (to > c.last) {
      const end = c.born + c.days.length * DAY, ms = Math.max(1, Math.min(to - c.last, end - c.last, HOUR)); if (c.demo > c.last) k.air.water = p.wants.water;
      Case.live(k, p, v, ms / HOUR); c.last += ms; c.hours = q.hours; c.wet = k.air.water; q.log.splice(0, q.log.length - 1);
      const d = c.days.at(-1), well = q.life.s * Math.max(0, 1 - Case.harm(k, p) / Life.LIMIT), n = d.n || 0; Object.assign(d, vals(c), { w: feel(c.wet), c: ((d.n ? d.c : 0) * n + well * ms) / (n + ms), n: n + ms });
      if (q.life.dead || c.last >= end || Case.grown(q, p, v)) d.m = Past.mark(q); v.t = q.t; v.fruit = q.f; if (q.life.s < 1) v.ps = pose(v.p, v.t, false);
      if (q.life.dead) return 'dead'; if (Case.grown(q, p, v)) return 'done';
      if (c.last >= end) c.days.push(newDay(c));
    }
    return '';
  }
  function pour(c, much) {
    c.wet = Math.min(100, c.wet + much); if (c.s !== 'grow') return; const k = of(c), { p, v } = Real.plant(c); k.air.water = c.wet;
    if (p && p.wants) { Case.sense(k, p); Case.trouble(k, p, 0); Signs.follow(v, k.plant.signs); }
  }
  const now = c => { c.days.at(-1).m = Past.mark(of(c).plant); };
  function end(c) { const { p } = Real.plant(c), q = of(c).plant; return { r: Grade.of(q, p.gen.tol).all, q: Grade.points(q, p.gen.tol).all }; }
  function keep() { for (const c of S.cases) { const k = live.get(c.seed); if (k && c.days) { c.q = Case.pack(k.plant); c.air = k.air; } } }
  return { of, now, ready, pass, pour, end, keep, drop: c => live.delete(c.seed), clear: () => live.clear() };
})();
