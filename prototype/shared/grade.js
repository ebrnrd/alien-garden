// Grade: how well a grown plant was kept, as a letter: S, A, B, C or D (docs/game_experience.md, "Finishing a plant").
//   of(q, tol): q: a plant of Case (care, life, signs); tol: its tolerances → { all, grew, now }: letters;  points(q, tol): the same as numbers, 0..1
// now:  its strength, times how little is wrong: what it feels at this moment or what it still shows, whichever is worse. So a knob turned right just before doesn't help until the signs are gone.
// grew: the same over its whole growth, from the diary of care. The first days count least, as nobody knows a new plant yet.
'use strict';
const Grade = (() => {
  const NOW = 0.6, LETTERS = [['S', 0.97], ['A', 0.84], ['B', 0.7], ['C', 0.5], ['D', 0]], N = 200, wrong = sum => Math.max(0, 1 - sum / Life.LIMIT);
  function points(q, tol) {
    let sum = 0, all = 0; for (let i = 1; i <= N; i++) { const t = i / N; sum += t * wrong(Life.danger(q.care, t, tol)); all += t; }
    const shows = Signs.KEYS.reduce((a, k) => a + (q.signs?.[k] || 0), 0), grew = sum / all, now = q.life.s * wrong(Math.max(shows, Life.danger(q.care, 1, tol))); return { all: NOW * now + (1 - NOW) * grew, grew, now };
  }
  const letter = x => LETTERS.find(l => x >= l[1])[0];
  function of(q, tol) { const p = points(q, tol), g = { all: letter(p.all), grew: letter(p.grew), now: letter(p.now) }; if (g.all === 'S' && g.grew !== 'S') g.all = 'A'; return g; }      // the best needs a good whole life
  return { points, of };
})();
if (typeof module !== 'undefined') module.exports = Grade;
