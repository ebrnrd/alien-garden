// Naming a plant: everyone who discovered it votes. Backing a name comes first, building a new one second.
// The words are trial words (the same as in prototype/catalogue), the other players and their votes are made up.
const Names = (() => {
  const list = (a, b) => [...new Set([...a, ...b.split(', ')])].sort();
  const FIRST = list(W1, 'Crooked, Tangled, Velvet, Folded, Upside-down, Enormous, Half, Pointed, Woven, Dusty, Unfinished, Striped, Borrowed, Grumpy, Shy, Patient, Sleepy, Nervous, Smug, Lonely, Cheerful, Confused, Stubborn, Jealous, Homesick, Bored, Hopeful, Dramatic, Foggy, Midnight, Tuesday, Thunder, Morning, Drizzle, Eclipse, Yesterday’s, Frozen, Twilight, Sunday, Late, Eternal, Windblown, Noble, Forgotten, Suspicious, Humble, Royal, Secret, Honest, Famous, Retired, Clever, Polite, Wandering, Ancient, Ordinary, Reluctant');
  const SECOND = list(W2, 'beard, tongue, rib, elbow, heart, knuckle, eyelash, spine, shoulder, tooth, ear, fist, shadow, skeleton, umbrella, teapot, chandelier, broom, trumpet, curtain, compass, pillow, suitcase, heron, moth, snail, octopus, badger, beetle, goose, eel, hedgehog, crab, owl, spider, whale, toad, lizard, widow, uncle, queen, baker, ghost, professor, twin, sailor, neighbour, giant, dancer, thief, grandmother, prophet, janitor');
  const grew = k => 5 + (spec(k).i * 7 + spec(k).p * 5) % 19;
  // Everyone who discovered a plant, you first.
  const finders = k => { const { i, p } = spec(k), n = 1 + (i * 11 + p * 3) % grew(k), l = Array.from({ length: n }, (_, j) => 'Username ' + (1 + (i * 13 + p * 29 + j * 7) % 97)); if (S.found.includes(k)) l[0] = 'You'; return l; };
  // What the others proposed, earliest first. Their first words are never used by the made-up names, so nothing clashes.
  const memo = {}, free = FIRST.filter(w => !W1.includes(w));
  function others(k) {
    if (memo[k]) return memo[k]; const { n, p, i } = spec(k), r = rnd(n * 611 + p * 97 + i * 13 + 3), who = finders(k).slice(1), v = Math.round(who.length * .75), m = v < 2 ? v : Math.min(v, 2 + Math.floor(r() * 5)), l = [];
    while (l.length < m) { const name = free[Math.floor(r() * free.length)] + ' ' + SECOND[Math.floor(r() * SECOND.length)]; if (!l.some(x => x.name === name)) l.push({ name, by: who[l.length], n: 1 }); }
    for (let j = m; j < v; j++) l[Math.floor(m * r() * r())].n++;
    return memo[k] = l;
  }
  const mine = k => S.votes?.[k] || (S.names?.[k] ? { vote: S.names[k], own: S.names[k] } : {}); // own: the one name you proposed
  function rows(k) { const v = mine(k), l = others(k).map(x => ({ ...x })); if (v.own) l.push({ name: v.own, by: 'You', n: 0 }); l.forEach(x => { if (x.name === v.vote) x.n++; }); return l.sort((a, b) => b.n - a.n); }
  function set(k, v) { (S.votes ||= {})[k] = v; if (S.names) delete S.names[k]; save(); Garden.stale(); }
  const end = k => Math.max(spec(k).n === S.sys ? S.leave : 0, (S.when?.[k] || 0) + 4 * DAY); // when the system leaves, but never before four days
  const open = k => S.found.includes(k) && now() < end(k);
  // Every name in use, or proposed for another plant: it can't be used twice.
  function taken(k) { const m = new Map(); for (let n = 1; n <= S.sys; n++) for (const p of [0, 1, 2]) for (const q of knownOf(n, p)) if (q !== k) for (const x of open(q) ? rows(q).map(x => x.name) : [nameOf(q)]) m.set(x, q); return m; }
  return {
    FIRST, SECOND, grew, finders, rows, mine, open, taken,
    of: k => rows(k)[0]?.name || (open(k) ? 'Unnamed' : spec(k).name),
    left: k => { const t = end(k) - now(), h = Math.ceil(t / HOUR), d = Math.ceil(t / DAY); return t > DAY ? `Final in ${d} days` : `Final in ${h} hour${h > 1 ? 's' : ''}`; },
    back(k, name) { set(k, { ...mine(k), vote: name }); }, propose(k, name) { set(k, { vote: name, own: name }); },
    tidy(k) { const v = mine(k); if (v.own && v.own !== v.vote) set(k, { vote: v.vote }); } // nobody backs it any more: the name is free again
  };
})();
