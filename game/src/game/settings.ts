// The settings of a case, and how their values are written.
import type { IconName } from '../design/icons.ts';

export type Setting = 'temperature' | 'light' | 'humidity' | 'soil';
export type Settings = Record<Setting, number>;

export const SOILS = ['Gritty', 'Lean', 'Loam', 'Rich', 'Peat'];
const WETNESS = ['Bone dry', 'Dry', 'Damp', 'Moist', 'Soaked'];

/** Water is told in words, not in numbers */
export const wetness = (water: number) => WETNESS[Math.min(4, Math.floor(water / 20))];

export const SETTINGS: Record<Setting, { name: string; icon: IconName; min: number; max: number; show(value: number): string }> = {
  temperature: { name: 'Temperature', icon: 'temperature', min: 0, max: 40, show: (v) => `${v}°` },
  light: { name: 'Light', icon: 'light', min: 0, max: 100, show: (v) => `${v}%` },
  humidity: { name: 'Humidity', icon: 'humidity', min: 0, max: 100, show: (v) => `${v}%` },
  soil: { name: 'Soil', icon: 'soil', min: 0, max: 4, show: (v) => SOILS[v] },
};
