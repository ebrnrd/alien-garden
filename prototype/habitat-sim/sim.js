// Habitat, type, sub-form and cross-trait mix (docs/plant_generation.md). The weights live in prototype/shared/plant-gen.js.
// Run: node prototype/habitat-sim/sim.js
const G = require('../shared/plant-gen.js');
const { LV, ORDER, TYPES, SF, genHabitat, typeProbs, subformProbs, rndOf } = G;

const pct = a => a.map(x => (x * 100).toFixed(0).padStart(3) + '%').join(' ');
const examples = {
  desert: { temp: 'hot', water: 'arid', hum: 'dry air', light: 'blazing', soil: 'gritty', season: 'dry rest', niche: 'rocky' },
  jungle: { temp: 'warm', water: 'moist', hum: 'saturated', light: 'deep shade', soil: 'rich', season: 'none', niche: 'understory' },
  meadow: { temp: 'cold', water: 'moderate', hum: 'moderate', light: 'bright', soil: 'loam', season: 'cold rest', niche: 'open' },
};
console.log('Worked examples (types W H C S G):');
for (const [n, h] of Object.entries(examples)) console.log(' ', n.padEnd(7), pct(typeProbs(h)));

const ODD = {
  'dry soil + wetland': h => (h.water == 'arid' || h.water == 'dry') && h.niche == 'wetland',
  'waterlogged + rocky': h => h.water == 'waterlogged' && h.niche == 'rocky',
  'waterlogged + dry air': h => h.water == 'waterlogged' && h.hum == 'dry air',
  'arid + humid/saturated': h => h.water == 'arid' && (h.hum == 'humid' || h.hum == 'saturated'),
  'understory + blazing': h => h.niche == 'understory' && h.light == 'blazing',
  'open/rocky + deep shade': h => (h.niche == 'open' || h.niche == 'rocky') && h.light == 'deep shade',
  'perched + blazing': h => h.niche == 'perched' && h.light == 'blazing',
  'perched + dry air': h => h.niche == 'perched' && h.hum == 'dry air',
  'hot/scorching + cold rest': h => (h.temp == 'hot' || h.temp == 'scorching') && h.season == 'cold rest',
  'frigid/cold + dry rest': h => (h.temp == 'frigid' || h.temp == 'cold') && h.season == 'dry rest',
  'arid/dry + peat': h => (h.water == 'arid' || h.water == 'dry') && h.soil == 'peat',
  'waterlogged + gritty': h => h.water == 'waterlogged' && h.soil == 'gritty',
};

const N = 100000;
const counts = {}; for (const v of ORDER) counts[v] = Object.fromEntries(LV[v].map(l => [l, 0]));
const typeSum = [0, 0, 0, 0, 0], combos = new Set(), odd = {}; let anyOdd = 0;
const subCount = {}, crossCount = {}, typeCount = {}; let anyCross = 0;
for (let i = 0; i < N; i++) {
  const seed = 'sim' + i, h = genHabitat(rndOf(seed));
  for (const v of ORDER) counts[v][h[v]]++;
  typeProbs(h).forEach((p, j) => typeSum[j] += p);
  combos.add(`${h.temp}/${h.water}/${h.niche}`);
  let a = false;
  for (const [k, f] of Object.entries(ODD)) if (f(h)) { odd[k] = (odd[k] || 0) + 1; a = true; }
  if (a) anyOdd++;
  const g = G.generate(seed, { weird: 0 });      // same seed: same habitat
  typeCount[g.type] = (typeCount[g.type] || 0) + 1;
  (subCount[g.type] ??= {})[g.sub] = (subCount[g.type][g.sub] || 0) + 1;
  if (g.cross) { anyCross++; const k = `${g.type}: ${g.cross}`; crossCount[k] = (crossCount[k] || 0) + 1; }
}
console.log(`\n${N} habitats (rule strength ${G.HAB_STRENGTH}, floor ${G.HAB_FLOOR}):`);
for (const v of ORDER) console.log(' ', v.padEnd(7), LV[v].map(l => `${l} ${(counts[v][l] / N * 100).toFixed(1)}%`).join(' · '));
console.log('\nType mix (target W20 H30 C15 S17 G18):', TYPES.map((t, j) => `${t} ${(typeSum[j] / N * 100).toFixed(1)}%`).join(' · '));
console.log(`\nOdd pairings: ${(anyOdd / N * 100).toFixed(1)}% of habitats have at least one`);
for (const k in ODD) console.log(' ', k.padEnd(26), ((odd[k] || 0) / N * 100).toFixed(2) + '%');
console.log('\ntemp/water/niche combinations seen:', combos.size, 'of', 7 * 5 * 5);

console.log('\nSub-forms (share within their type, and of all plants):');
for (const t of TYPES) console.log(' ', t.padEnd(9), Object.keys(SF[t].base).map(n => `${n} ${((subCount[t][n] || 0) / typeCount[t] * 100).toFixed(0)}% (${((subCount[t][n] || 0) / N * 100).toFixed(1)})`).join(' · '));
console.log(`\nCross-traits: ${(anyCross / N * 100).toFixed(1)}% of plants have one`);
for (const k of Object.keys(crossCount).sort()) console.log(' ', k.padEnd(28), `${(crossCount[k] / typeCount[k.split(':')[0]] * 100).toFixed(1)}% of the type`);
console.log('\nWorked examples, sub-form odds:');
for (const [n, h] of Object.entries(examples)) {
  console.log(' ', n);
  for (const t of TYPES) { const [names, p] = subformProbs(t, h); console.log('    ', t.padEnd(9), names.map((x, i) => `${x} ${(p[i] * 100).toFixed(0)}%`).join(' · ')); }
}
