// The guide's contents: what can be seen on a plant, and what could be behind it. It never says which one it is, as most signs belong to several problems.
// Which problem shows which sign comes from the engine, so the guide can't disagree with the game. The words are in content/texts.json.
import { Signs } from 'virtual:engine';
import type { IconName } from '../design/icons.ts';
import type { GuidePicture } from '../engine/guide.ts';
import { say } from '../texts.ts';

export interface Cause {
  name: string;
  icon: IconName;
}
const CAUSES: Record<string, Cause> = {
  cold: { name: say('causes.cold'), icon: 'temperature' },
  hot: { name: say('causes.hot'), icon: 'temperature' },
  dark: { name: say('causes.dark'), icon: 'light' },
  bright: { name: say('causes.bright'), icon: 'light' },
  dry: { name: say('causes.dry'), icon: 'water' },
  wet: { name: say('causes.wet'), icon: 'water' },
  dryair: { name: say('causes.dryair'), icon: 'humidity' },
  damp: { name: say('causes.damp'), icon: 'humidity' },
  poor: { name: say('causes.poor'), icon: 'soil' },
  rich: { name: say('causes.rich'), icon: 'soil' },
  many: { name: say('causes.many'), icon: 'plants' },
  one: { name: say('causes.one'), icon: 'plants' },
};

export interface Sign {
  id: string;
  name: string;
  /** What its picture looks at, on which plant */
  picture: GuidePicture;
  causes: Cause[];
}
const sign = (id: string, name: string, on: GuidePicture['on'], spot: GuidePicture['spot']): Sign => ({ id, name, picture: { on, spot, sign: id }, causes: Signs.causes(id).map((x) => CAUSES[x]) });
/** What bad care leaves behind for good. care: the setting that shows it best */
const mark = (id: string, name: string, spot: GuidePicture['spot'], care: GuidePicture['care'], causes: string[]): Sign => ({ id, name, picture: { on: 'leafy', spot, care }, causes: causes.map((x) => CAUSES[x]) });

/** Sorted by where to look */
export const PARTS: { name: string; signs: Sign[] }[] = [
  {
    name: say('guide.leaves'),
    signs: [
      sign('droop', say('signs.droop'), 'leafy', 'all'),
      sign('edges', say('signs.edges'), 'broad', 'leaf'),
      sign('tips', say('signs.tips'), 'broad', 'tip'),
      sign('leafDark', say('signs.leafDark'), 'broad', 'leaf'),
      sign('bleach', say('signs.bleach'), 'broad', 'top'),
      sign('dull', say('signs.dull'), 'broad', 'leaf'),
      sign('veins', say('signs.veins'), 'broad', 'leaf'),
      sign('beads', say('signs.beads'), 'broad', 'leaf'),
      sign('drop', say('signs.drop'), 'leafy', 'all'),
    ],
  },
  {
    name: say('guide.stem'),
    signs: [
      sign('stemDark', say('signs.stemDark'), 'cactus', 'stem'),
      sign('base', say('signs.base'), 'cactus', 'foot'),
      sign('crack', say('signs.crack'), 'cactus', 'stem'),
      sign('crease', say('signs.crease'), 'cactus', 'stem'),
      sign('rot', say('signs.rot'), 'cactus', 'stem'),
      sign('sap', say('signs.sap'), 'cactus', 'sap'),
      sign('mould', say('signs.mould'), 'broad', 'mould'),
      sign('dieback', say('signs.dieback'), 'leafy', 'end'),
      sign('airRoots', say('signs.airRoots'), 'cactus', 'airRoots'),
    ],
  },
  {
    name: say('guide.roots'),
    signs: [sign('rootDark', say('signs.rootDark'), 'broad', 'root'), sign('rootTips', say('signs.rootTips'), 'broad', 'root'), sign('rootThin', say('signs.rootThin'), 'leafy', 'root')],
  },
  {
    name: say('guide.whole'),
    signs: [
      { id: 'weak', name: say('signs.weak'), picture: { on: 'leafy', spot: 'all', weak: true }, causes: [CAUSES.many, CAUSES.one] },
    ],
  },
  {
    name: say('guide.growth'),
    signs: [
      mark('long', say('signs.long'), 'all', ['light', -1], ['dark', 'hot']),
      mark('small', say('signs.small'), 'all', ['temp', -1], ['cold', 'dry', 'bright', 'poor']),
      mark('bloom', say('signs.bloom'), 'all', ['soil', 1], ['dark', 'dry', 'rich', 'cold', 'hot', 'wet', 'poor', 'dryair']),
      mark('few', say('signs.few'), 'root', ['water', 1], ['wet', 'dark', 'cold']),
    ],
  },
];
