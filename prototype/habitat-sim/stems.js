// Skeleton parameters from the habitat: what stems tell the player, and how often each level shows up.
// The weights live in prototype/shared/plant-gen.js. Run: node prototype/habitat-sim/stems.js [weird]
const G = require('../shared/plant-gen.js');
const WEIRD = process.argv[2] !== undefined ? +process.argv[2] : 0.3;

const N = 200000, plants = [];
for (let i = 0; i < N; i++) { const g = G.generate('st' + i, { weird: WEIRD }); plants.push([g.habitat, { ...g.P, sub: g.sub }]); }

const shade = h => h.light === 'deep shade' || h.light === 'partial';
const sunny = h => h.light === 'bright' || h.light === 'blazing';
const dryW = h => h.water === 'arid' || h.water === 'dry';
const exposed = h => dryW(h) || h.niche === 'open' || h.niche === 'rocky';
const coldT = h => ['frigid', 'cold', 'cool'].includes(h.temp);
const windy = h => h.niche === 'open' || h.niche === 'rocky' || h.temp === 'frigid' || h.temp === 'cold';
const hotDry = h => ['warm', 'hot', 'scorching'].includes(h.temp) && dryW(h);
const hangHab = h => h.niche === 'perched' || h.hum === 'humid' || h.hum === 'saturated';
const storeHab = h => dryW(h) || h.season === 'dry rest';
const TELLS = [
  ['Long internodes', P => P.internodes === 'long', 'shade (deep or partial)', shade],
  ['Short internodes and bushy (depth 2+)', P => P.internodes === 'short' && +P.depth >= 2, 'bright or blazing light', sunny],
  ['Low and stout, creeping, cushion or mat', P => ['creeping', 'cushion', 'mat'].includes(P.sub) || (['tiny', 'small'].includes(P.size) && P.stout === 'stout'), 'open, rocky or cold', windy],
  ['Thick fleshy stem', P => P.kind === 'fleshy', 'arid or dry soil', dryW],
  ['Armature', P => P.arm !== 'none', 'dry soil, open or rocky', exposed],
  ['Reed-like: soft, upright, unbranched, straight, medium+', P => P.kind === 'herbaceous' && ['upright', 'tuft'].includes(P.sub) && P.depth === '0' && P.curve === 'straight' && !['tiny', 'small'].includes(P.size), 'wetland', h => h.niche === 'wetland'],
  ['Hanging (drooping or curling-back branches, trailing, strings)', P => P.angle === 'drooping' || P.angle === 'curl back' || P.sub === 'trailing' || P.sub === 'strings', 'perched or humid air', hangHab],
  ['Cone tree (leader, flat or drooping branches)', P => P.sub === 'tree' && P.pattern === 'leader' && ['flat', 'drooping'].includes(P.angle), 'cool or colder', coldT],
  ['Umbrella crown (tree, branches high and flat)', P => P.sub === 'tree' && P.place === 'high' && P.angle === 'flat', 'warm or hotter and dry', hotDry],
  ['Leafless', P => P.leaf === 'none', 'arid or dry soil', dryW],
  ['Huge or large leaves', P => P.leaf === 'large' || P.leaf === 'huge', 'shade (deep or partial)', shade],
  ['Segmented (jointed) stems', P => P.taper === 'segmented' || P.b_taper === 'segmented', 'wetland or waterlogged', h => h.niche === 'wetland' || h.water === 'waterlogged'],
  ['Beaded stems', P => P.taper === 'beaded' || P.b_taper === 'beaded', 'perched, dry, or dry rest', h => h.niche === 'perched' || storeHab(h)],
  ['Club or swollen stems', P => ['club', 'swollen middle'].includes(P.taper), 'dry soil or dry rest', storeHab],
  ['Coiling stems', P => P.curve === 'coil' || P.b_curve === 'coil', 'perched or humid air', hangHab],
  ['Kinked or spiral stems', P => ['kinked', 'spiral'].includes(P.curve), 'open, rocky or cold', windy],
  ['Crown on one side (flag)', P => P.place === 'one side', 'open or rocky', h => h.niche === 'open' || h.niche === 'rocky'],
  ['Hooked tip', P => P.curve === 'hooked tip' || P.b_curve === 'hooked tip', 'shade (deep or partial)', shade],
  // new body plans (no Earth match): does the body plan itself hint at the home?
  ['Arch', P => P.sub === 'arch', 'open or rocky', h => h.niche === 'open' || h.niche === 'rocky'],
  ['Stilt', P => P.sub === 'stilt', 'wetland or waterlogged', h => h.niche === 'wetland' || h.water === 'waterlogged'],
  ['Fountain', P => P.sub === 'fountain', 'humid or saturated air', h => h.hum === 'humid' || h.hum === 'saturated'],
  ['Tentacle', P => P.sub === 'tentacle', 'perched or humid air', hangHab],
  ['Net', P => P.sub === 'net', 'understory or saturated air', h => h.niche === 'understory' || h.hum === 'saturated'],
  ['Ladder', P => P.sub === 'ladder', 'understory or wetland', h => h.niche === 'understory' || h.niche === 'wetland'],
  ['Balloon stack', P => P.sub === 'balloon stack', 'dry soil or dry rest', storeHab],
  ['Spring (any kind)', P => P.sub.endsWith('spring'), 'open or rocky', h => h.niche === 'open' || h.niche === 'rocky'],
  ['Lantern', P => P.sub === 'lantern', 'wetland or waterlogged', h => h.niche === 'wetland' || h.water === 'waterlogged'],
  ['Periscope', P => P.sub === 'periscope', 'shade (deep or partial)', shade],
];
console.log(`What stems tell the player (${N} wild plants, weirdness ${WEIRD}).`);
console.log('"Reliability": of the plants that show it, how many come from that habitat. "Likelier": how many times likelier in that habitat than outside it. "Same sub-form": the same, comparing like with like.');
console.log('Tell'.padEnd(64), 'shown by', ' habitat'.padEnd(28), 'reliab.', 'vs all', ' likelier', ' same sub-form');
for (const [name, tell, hname, hab] of TELLS) {
  let shown = 0, hit = 0, base = 0;
  const S = {};
  for (const [h, P] of plants) {
    const hh = hab(h), t = tell(P);
    if (hh) base++; if (t) { shown++; if (hh) hit++; }
    const c = S[P.sub] ??= [0, 0, 0, 0]; const i = hh ? 0 : 2; c[i]++; if (t) c[i + 1]++;
  }
  const lift = (hit / base) / ((shown - hit) / (N - base));
  let a = 0, b = 0;
  for (const [hn, ht, on, ot] of Object.values(S)) if (hn && on) { const w = hn + on; a += w * ht / hn; b += w * ot / on; }
  console.log(name.padEnd(64), `${(shown / N * 100).toFixed(1)}%`.padStart(7), ' ', hname.padEnd(27), `${(hit / shown * 100).toFixed(0)}%`.padStart(6),
    `${(base / N * 100).toFixed(0)}%`.padStart(7), `×${lift.toFixed(1)}`.padStart(8), `×${(a / b).toFixed(1)}`.padStart(10));
}

console.log('\nParameter mix over all plants:');
for (const k of [...Object.keys(G.PARAMS), ...Object.keys(G.BRANCH)]) {
  const c = {}; for (const [, P] of plants) c[P[k]] = (c[P[k]] || 0) + 1;
  console.log(' ', k.padEnd(10), Object.entries(c).sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l} ${(n / N * 100).toFixed(1)}%`).join(' · '));
}
