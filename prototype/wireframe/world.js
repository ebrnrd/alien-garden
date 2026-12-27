// The shared world: what all players have in common, and the made-up players in it. No page in here, it also runs in Node (world-test.js).
// This is the door between the screens and the rules. Later a server can stand behind the same functions.
// The world is worked out from its settings and the list of what you did (log), so a save stays small and always gives the same world again.
//   open({ seed, size, t0, hard, words }, log)   size: players, you included.  t0: arrival at star 1.  hard(n, p): difficulty 1 to 5
//   to(t)      moves the clock. Everything below answers for that moment
//   act(...)   what you do; it is added to the log
const World = (() => {
  const HOUR = 36e5, DAY = 24 * HOUR, STAY = 14 * DAY, YOU = 0, MOST = 750; // MOST: the highest number of plants in a system
  const rnd = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let o, log, clock, heap, seq, players, stars, recs, names, dry;

  // ---------- time ----------
  const arriveAt = n => o.t0 + (n - 1) * (STAY + HOUR), leaveAt = n => arriveAt(n) + STAY;
  const starAt = t => Math.floor((t - o.t0) / (STAY + HOUR)) + 1, travelling = t => t >= leaveAt(starAt(t));
  const before = (a, b) => a[0] < b[0] || a[0] === b[0] && a[1] < b[1];
  function push(t, f) { const e = [t, seq++, f]; let i = heap.push(e) - 1; while (i) { const k = i - 1 >> 1; if (!before(e, heap[k])) break; heap[i] = heap[k]; i = k; } heap[i] = e; }
  function pop() { const top = heap[0], e = heap.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && before(heap[k + 1], heap[k])) k++; if (!before(heap[k], e)) break; heap[i] = heap[k]; i = k; } heap[i] = e; } return top; }
  function to(t) { while (heap[0][0] <= t) { const e = pop(); clock = e[0]; e[2](); } clock = Math.max(clock, t); }

  // ---------- a star and its plants ----------
  const days = key => { const [n, p, i] = key.split('-').map(Number); return 3 + Math.floor(rnd(n * 6151 + p * 769 + i * 97 + 11)() * 5); }; // how many days a plant grows
  function arrive(n) {
    // About one plant per player who was active at the star before
    const active = n === 1 ? o.size : players.filter(P => P.acted === n - 1).length, all = Math.max(3, Math.min(o.most || MOST, Math.round(active * (o.per || 1))));
    const w = [0, 1, 2].map(p => [4, 3, 4, 2][(p + n + 1) % 4]), sum = w[0] + w[1] + w[2], c = w.map(x => Math.max(1, Math.floor(all * x / sum)));
    for (let p = 0; c[0] + c[1] + c[2] < all; p = (p + 1) % 3) c[p]++; while (c[0] + c[1] + c[2] > all) c[c.indexOf(Math.max(...c))]--;
    stars[n] = { aboard: o.size, planets: c.map((m, p) => ({ known: [], all: Array.from({ length: m }, (_, i) => { const key = `${n}-${p}-${i}`, r = { key, n, p, i, out: 0, since: 0, finders: [], growers: new Map(), props: [], name: '' }; recs.set(key, r); return r; }) })) };
    // Some players stop, others come instead
    if (n > 1) for (const P of players.filter(P => P.id !== YOU && P.r() < .08)) { P.left = true; join(); }
    players = players.filter(P => !P.left);
    push(arriveAt(n + 1), () => arrive(n + 1));
  }
  // ---------- packets ----------
  const undiscovered = (n, p) => stars[n] ? stars[n].planets[p].all.filter(r => !r.since) : [];
  const canTake = (r, t) => r.since && !travelling(t) && (r.n === starAt(t) || r.since >= leaveAt(r.n) && t < r.since + 4 * DAY); // found after the departure: four more days
  // An unknown packet holds the undiscovered plant that the fewest people have
  function unknown(n, p, held, r) { let best = [], m = 1 / 0; for (const x of undiscovered(n, p)) if (!held.includes(x.key)) { if (x.out < m) { m = x.out; best = []; } if (x.out === m) best.push(x); } return best[Math.floor(r() * best.length)]; }

  // ---------- a grown plant, and its name ----------
  const lastVote = r => r.voting ? r.voting + 4 * DAY : 1 / 0; // four days after the first proposal, always. Without one there is no end
  function grew(id, r, sown, q) {
    const first = (!r.since || sown <= r.since) && !r.finders.includes(id);
    if (!r.since) { r.since = clock; stars[r.n].planets[r.p].known.push(r); }
    if (first) r.finders.push(id);
    const g = r.growers.get(id); if (!g || q > g.q) r.growers.set(id, { id, q, t: clock }); return first;
  }
  const lead = r => r.props.reduce((a, b) => !a || b.votes.size > a.votes.size ? b : a, null); // equal votes: the earliest wins
  function settle(r) { r.name = lead(r)?.name || ''; r.props.forEach(x => { if (x.name !== r.name) names.delete(x.name); }); r.closed = r.props; }
  const release = (r, x) => { r.props.splice(r.props.indexOf(x), 1); names.delete(x.name); };
  function vote(id, r, name) { const x = r.props.find(x => x.name === name); if (!x || clock >= lastVote(r)) return false; r.props.forEach(x => x.votes.delete(id)); x.votes.add(id); return true; }
  function propose(id, r, name) {
    if (names.has(name) || clock >= lastVote(r)) return false; const old = r.props.find(x => x.by === id);
    if (!r.voting) { r.voting = clock; push(lastVote(r), () => settle(r)); }
    r.props.push({ name, by: id, votes: new Set() }); names.set(name, r.key); vote(id, r, name); if (old && !old.votes.size) release(r, old); return true;
  }

  // ---------- the made-up players ----------
  // Usernames: invented words, everyday words, or both, at most 14 characters. Each is used once.
  const ONE = 'b,br,d,dr,f,fl,g,h,j,k,kr,l,m,n,p,pl,r,s,sk,t,tr,v,w,z'.split(','), TWO = 'a,e,i,o,u,a,e,i,o'.split(','), END = ',,,n,l,k,s,x,r,m'.split(',');
  const A = 'tiny,lazy,mossy,dizzy,rusty,sunny,lost,odd,wild,salty,fuzzy,blue,cold,late,loud,plain,round,sour'.split(','), B = 'fern,otter,kettle,pebble,comet,turnip,noodle,button,radish,pigeon,cactus,biscuit,walnut,puddle,sock,mango,lamp,moss,toast,cloud'.split(',');
  const RUDE = /ana|coc|cok|cum|dic|dik|fag|fuk|fuc|jap|kik|kak|nig|naz|nip|pak|pis|pus|rap|sex|slu|tit|tra[nsp]|vag|wan|hom|hor|jiz|gip|spi|kra[ut]|neg|bi[ct]|pen[ia]|pip|pori|poro|fud|fan|hoe|pro[sn]|sku|kun/; // syllables can meet by accident
  let users, used;
  function username(id) {
    const r = rnd(o.seed * 31 + id * 7907 + 3), of = l => l[Math.floor(r() * l.length)], word = n => Array.from({ length: n }, () => of(ONE) + of(TWO)).join('') + of(END), num = () => String(Math.floor(r() * (r() < .5 ? 10 : 100)));
    for (;;) {
      const x = r(), n = x < .2 ? word(2) : x < .26 ? word(3) : x < .38 ? word(2) + num() : x < .62 ? of(A) + of(['_', '', '.']) + of(B) : x < .8 ? of(B) + num() : x < .9 ? of(B) + '_' + word(1) : word(2) + '_' + of(B);
      if (n.length > 3 && n.length < 15 && !used.has(n) && !RUDE.test(n)) { used.add(n); return n; }
    }
  }
  let born = 0;
  function join(you) {
    const id = born++, r = rnd(o.seed * 7919 + id * 104729 + 17), P = { id, r, say: rnd(o.seed * 101 + id * 7307 + 29), cases: [null, null, null], packs: [], acted: 0 }; players.push(P); users[id] = you ? 'You' : username(id); if (you) return;
    Object.assign(P, { keen: o.daily ? 1 : .55 + r() * .45, bold: r() < .12 ? .15 : .55 + r() * .45, clumsy: .5 + r(), care: r(), taste: [.4 + r(), .4 + r(), .4 + r()], both: r() < .3 }); // both: plants several seeds of one plant at once
    let day = Math.max(clock, o.t0) + r() * DAY; const next = () => { day += DAY; push(day + (r() - .5) * 4 * HOUR, visit); };
    const visit = () => { if (P.left) return; if (r() < P.keen) play(P); next(); }; push(day, visit);
  }
  // Names have a chance of their own (say), so changing their rules doesn't change who discovers what
  function named(P, r) {
    if (clock >= lastVote(r)) return; const x = P.say();
    if (r.props.length && x < .15) return;
    if (r.props.length && x < .8) { let k = P.say() * r.props.reduce((a, b) => a + b.votes.size, 0); return vote(P.id, r, (r.props.find(b => (k -= b.votes.size) < 0) || r.props[0]).name); }
    const { first, second } = o.words; for (let i = 0; i < 40; i++) if (propose(P.id, r, first[Math.floor(P.say() * first.length)] + ' ' + second[Math.floor(P.say() * second.length)])) return; dry++;
  }
  function play(P) {
    const t = clock, r = P.r, n = starAt(t);
    P.cases = P.cases.map(c => { if (!c || t < c.end) return c; if (c.first) named(P, recs.get(c.key)); return null; });
    const growing = k => P.cases.some(c => c && c.key === k), isNew = k => !recs.get(k).since;
    // Whoever looks for new plants throws away what has been found in the meantime
    P.packs = P.packs.filter(k => { if (!k.un || isNew(k.key) || r() > P.bold) return true; if (k.n === 3) recs.get(k.key).out--; return false; });
    for (let i = 0; i < 3; i++) {
      if (P.cases[i]) continue;
      let k = P.packs.find(k => !growing(k.key)) || P.both && P.packs.find(k => isNew(k.key));
      if (!k && P.packs.length < 3 && !travelling(t)) {
        const held = [...P.packs, ...P.cases].filter(Boolean).map(x => x.key); let x = null;
        if (r() < P.bold) { const w = P.taste.map((v, p) => v * undiscovered(n, p).length), a = w[0] + w[1] + w[2]; let z = r() * a; const p = w.findIndex(v => v && (z -= v) < 0); if (p >= 0) x = unknown(n, p, held, r); }
        if (!x) { const l = stars[n].planets.flatMap(q => q.known); x = l[Math.floor(r() * l.length)]; if (x && held.includes(x.key)) x = null; }
        if (x) { k = { key: x.key, un: !x.since, n: 3, tries: 0 }; x.out++; P.packs.push(k); P.acted = n; }
      }
      k ||= P.packs[0]; if (!k) continue;
      const x = recs.get(k.key), d = days(k.key), dies = r() < Math.min(.6, (.03 + .04 * o.hard(x.n, x.p)) * P.clumsy / (1 + k.tries)); k.tries++;
      P.cases[i] = { key: k.key, sown: t, dies, end: t + (dies ? 2 + Math.floor(r() * 3) : d) * DAY, q: Math.min(1, .55 + r() * .4 + P.care * .15) }; P.acted = n;
      // It is in the catalogue the moment it is fully grown. The name waits for the next visit
      if (!dies) { const c = P.cases[i]; push(c.end, () => { c.first = grew(P.id, x, c.sown, c.q); }); }
      if (!--k.n) P.packs.splice(P.packs.indexOf(k), 1);
    }
  }

  // ---------- what you do ----------
  const DO = {
    take: key => { recs.get(key).out++; players[0].acted = starAt(clock); return true; },
    drop: key => { recs.get(key).out--; return true; }, // a packet thrown away without planting any of it
    grew: (key, sown, q) => grew(YOU, recs.get(key), sown, q),
    vote: (key, name) => vote(YOU, recs.get(key), name), propose: (key, name) => propose(YOU, recs.get(key), name),
    tidy: key => { const r = recs.get(key), x = r.props.find(x => x.by === YOU && !x.votes.size); if (x && !r.closed) release(r, x); return true; } // nobody backs your name any more: it is free again
  };
  function act(t, what, ...a) { to(t); const ok = DO[what](...a); if (ok !== false || what === 'grew') log.push([clock, what, ...a]); return ok; }
  function open(settings, done) {
    o = settings; log = []; clock = -1 / 0; heap = []; seq = born = dry = 0; players = []; stars = []; recs = new Map(); names = new Map(); users = []; used = new Set();
    join(true); while (players.length < o.size) join(); push(o.t0, () => arrive(1));
    // arriving comes before the first visits, which are later than t0
    for (const [t, what, ...a] of done || []) act(t, what, ...a); return log;
  }
  const who = id => users[id], rec = k => recs.get(k);
  return {
    open, to, act, days, arriveAt, leaveAt, starAt,
    aboard: () => players.length, count: (n, p) => stars[n] ? stars[n].planets[p].all.length : 0,
    known: (n, p) => stars[n] ? stars[n].planets[p].known.map(r => r.key) : [], undiscovered: (n, p) => undiscovered(n, p).map(r => r.key),
    since: k => rec(k)?.since || 0, canTake: k => !!canTake(rec(k), clock), unknown: (n, p, held) => unknown(n, p, held, Math.random)?.key,
    finders: k => { const l = rec(k).finders; return (l.includes(YOU) ? [YOU, ...l.filter(x => x !== YOU)] : l).map(who); },
    growers: k => [...rec(k).growers.values()].sort((a, b) => b.q - a.q || a.t - b.t).map(g => ({ who: who(g.id), q: g.q, v: g.id })), // best first, with equal results the earlier one
    rows: k => rec(k).props.map(x => ({ name: x.name, by: who(x.by), n: x.votes.size })).sort((a, b) => b.n - a.n),
    yours: k => { const l = rec(k).props; return { vote: l.find(x => x.votes.has(YOU))?.name, own: l.find(x => x.by === YOU)?.name }; },
    name: k => { const r = rec(k); return r.closed ? r.name : lead(r)?.name || ''; }, taken: () => names, lastVote: k => lastVote(rec(k)),
    test: () => ({ recs, stars, players, names, dry })
  };
})();
if (typeof module !== 'undefined') module.exports = World;
