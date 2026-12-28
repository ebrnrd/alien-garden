// The guide's contents: what can be seen on a plant, and what could be behind it. It never says which one it is, as most signs belong to several problems.
// Which problem shows which sign comes from the engine, so the guide can't disagree with the game. All words are placeholders.
import { Signs } from 'virtual:engine';
import type { IconName } from '../design/icons.ts';
import type { GuidePicture } from '../engine/guide.ts';

export interface Cause {
  name: string;
  icon: IconName;
}
const CAUSES: Record<string, Cause> = {
  cold: { name: 'Too cold', icon: 'temperature' },
  hot: { name: 'Too hot', icon: 'temperature' },
  dark: { name: 'Too dark', icon: 'light' },
  bright: { name: 'Too bright', icon: 'light' },
  dry: { name: 'Too little water', icon: 'water' },
  wet: { name: 'Too much water', icon: 'water' },
  dryair: { name: 'Air too dry', icon: 'humidity' },
  damp: { name: 'Air too damp', icon: 'humidity' },
  poor: { name: 'Soil too poor', icon: 'soil' },
  rich: { name: 'Soil too rich', icon: 'soil' },
  many: { name: 'Several problems at once', icon: 'plants' },
  one: { name: 'One problem it can hardly bear', icon: 'plants' },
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
    name: 'Leaves',
    signs: [
      sign('droop', 'Leaves hang', 'leafy', 'all'),
      sign('roll', 'Leaves rolled up', 'broad', 'leaf'),
      sign('edges', 'Cracked leaf edges', 'broad', 'leaf'),
      sign('tips', 'Dark leaf tips', 'broad', 'tip'),
      sign('leafDark', 'Dark patches on leaves', 'broad', 'leaf'),
      sign('drop', 'Lower leaves fall', 'leafy', 'all'),
    ],
  },
  {
    name: 'Stem',
    signs: [
      sign('stemDark', 'Dark patches on the stem', 'cactus', 'stem'),
      sign('base', 'Dark at the foot', 'cactus', 'foot'),
      sign('crack', 'Cracks in the stem', 'cactus', 'stem'),
      sign('crease', 'Thin and creased', 'cactus', 'stem'),
      sign('rot', 'Small round spots', 'cactus', 'stem'),
    ],
  },
  {
    name: 'Roots',
    signs: [sign('rootDark', 'Dark patches on roots', 'broad', 'root'), sign('rootTips', 'Dead root tips', 'broad', 'root'), sign('rootThin', 'Thin, bare roots', 'leafy', 'root')],
  },
  {
    name: 'Whole plant',
    signs: [
      sign('lean', 'Leans to one side', 'leafy', 'all'),
      sign('dull', 'Dull, pattern fades', 'broad', 'leaf'),
      sign('old', 'Oldest parts turn pale', 'broad', 'old'),
      sign('bleach', 'Pale patches', 'broad', 'top'),
      sign('mould', 'Grey mould', 'broad', 'mould'),
      { id: 'weak', name: 'Grey and drying out', picture: { on: 'leafy', spot: 'all', weak: true }, causes: [CAUSES.many, CAUSES.one] },
    ],
  },
  {
    name: 'Growth',
    signs: [
      mark('long', 'Long, thin stems', 'all', ['light', -1], ['dark', 'hot']),
      mark('small', 'Small and stunted', 'all', ['temp', -1], ['cold', 'dry', 'bright', 'poor']),
      mark('bloom', 'Few or no flowers', 'all', ['soil', 1], ['dark', 'dry', 'rich', 'cold', 'hot', 'wet', 'poor', 'dryair']),
      mark('few', 'Few, short roots', 'root', ['water', 1], ['wet', 'dark', 'cold']),
    ],
  },
];
