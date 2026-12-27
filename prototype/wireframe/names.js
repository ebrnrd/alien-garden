// Naming a plant: everyone who discovered it votes. Backing a name comes first, building a new one second.
// The words are trial words (words.js). Proposals and votes of the others come from the shared world (world.js).
const Names = (() => {
  const end = World.lastVote, open = k => now() < end(k) && S.grown.some(y => y.key === k && y.first); // only once you have seen its life
  const send = (what, k, ...a) => { const ok = tell(what, k, ...a); Garden.stale(); return ok; };
  return {
    FIRST: Words.first, SECOND: Words.second, finders: World.finders, rows: World.rows, mine: World.yours, open,
    taken(k) { const m = new Map(World.taken()); World.rows(k).forEach(x => m.delete(x.name)); return m; }, // every name in use, or proposed for another plant
    left: k => { const t = end(k) - now(); if (t === 1 / 0) return ''; const h = Math.ceil(t / HOUR), d = Math.ceil(t / DAY); return t > DAY ? `Final in ${d} days` : `Final in ${h} hour${h > 1 ? 's' : ''}`; },
    back: (k, name) => send('vote', k, name), propose: (k, name) => send('propose', k, name), // propose: false if somebody else just took the name
    tidy(k) { const v = World.yours(k); if (v.own && v.own !== v.vote) send('tidy', k); } // nobody backs it any more: the name is free again
  };
})();
