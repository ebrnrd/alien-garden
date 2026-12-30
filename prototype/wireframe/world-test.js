// Lets the made-up players play for months and measures how the rules hold up. In a terminal: node prototype/wireframe/world-test.js
const World = require('./world.js'), Words = require('./words.js'), DAY = 864e5;
const hard = (n, p) => [2, 4, 1, 5][(p + n + 5) % 4], mid = l => l.sort((a, b) => a - b)[l.length >> 1], pc = x => Math.round(x * 100) + ' %';
const STARS = 6; // the first star only guesses how many are active, so it is left out
function run(size, per, worlds, most, daily, planets = 3) {
  const R = { plants: [], done: [], share: [], last: [], half: [], finders: [], alone: [], growers: [], most: [], props: [], none: [], per: [], names: [], late: [] }; let ms = 0, dry = 0;
  for (let s = 1; s <= worlds; s++) {
    const t0 = 1e12, a = performance.now(); World.open({ seed: s, size, t0, hard, words: Words, per, most, daily, planets: () => planets }); World.to(World.arriveAt(STARS + 2)); ms += performance.now() - a;
    const { recs, stars, names, dry: d } = World.test(); dry += d; R.names.push(names.size);
    for (let n = 2; n <= STARS + 1; n++) {
      const l = [...recs.values()].filter(r => r.n === n), end = World.leaveAt(n), t = l.filter(r => r.since && r.since < end), day = r => (r.since - World.arriveAt(n)) / DAY;
      R.plants.push(l.length); R.share.push(t.length / l.length); R.done.push(t.length === l.length); if (t.length === l.length) R.last.push(Math.max(...t.map(day)));
      const f = t.map(day).sort((a, b) => a - b); R.half.push(f[Math.ceil(l.length / 2) - 1] ?? 14);
      const who = new Map(); l.filter(r => r.since).forEach(r => { R.finders.push(r.finders.length); R.alone.push(r.finders.length === 1); R.growers.push(r.growers.size); R.props.push(r.props.length); r.finders.forEach(id => who.set(id, (who.get(id) || 0) + 1)); });
      R.none.push(1 - who.size / (size - 1)); R.per.push([...who.values()].reduce((a, b) => a + b, 0) / (size - 1));
    }
  }
  const av = l => l.reduce((a, b) => a + +b, 0) / l.length;
  return { players: size, planets, visits: daily ? 'every day' : '4 of 5 days', 'plants per player': per, plants: Math.round(av(R.plants)), complete: pc(av(R.done)), 'found in time': pc(av(R.share)), 'half found, day': av(R.half).toFixed(1), 'last found, day': R.last.length ? mid(R.last).toFixed(1) : '-', 'finders per plant': av(R.finders).toFixed(1), 'found by one only': pc(av(R.alone)), 'growers, middle': mid(R.growers), 'growers, most': Math.max(...R.growers), 'proposals per plant': av(R.props).toFixed(1), 'found nothing': pc(av(R.none)), 'finds per player': av(R.per).toFixed(1), 'names in use': Math.round(av(R.names)), 'no free name': dry, 'ms per star': (ms / worlds / (STARS + 1)).toFixed(0) };
}
if (require.main === module) {
  console.log(Words.first.length, 'x', Words.second.length, '=', Words.first.length * Words.second.length, 'names');
  console.table([[5, 1, 60], [5, 2, 60], [5, 3, 60], [50, .7, 20], [50, 1, 20], [50, 1, 20, 0, true], [50, 1, 20, 0, false, 2], [50, 1, 20, 0, false, 4], [50, 1.5, 20], [1000, .5, 2], [1000, .75, 2], [1000, .75, 2, 0, true], [1000, 1, 2, 1000]].map(a => run(...a)).reduce((t, r) => { for (const k in r) (t[k] ||= {})[`${r.players} x ${r['plants per player']}${r.visits === 'every day' ? ' daily' : ''}${r.planets === 3 ? '' : `, ${r.planets} planets`}`] = r[k]; return t; }, {}));
}
