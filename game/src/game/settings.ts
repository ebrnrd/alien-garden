// The settings of a case, and how their values are written.
import type { IconName } from '../design/icons.ts';
import { say } from '../texts.ts';

export type Setting = 'temperature' | 'light' | 'water' | 'humidity' | 'soil';
export type Settings = Record<Setting, number>;

export const SOILS = [say('settings.soil1'), say('settings.soil2'), say('settings.soil3'), say('settings.soil4'), say('settings.soil5')];

/** With a real minus */
export const degrees = (v: number) => String(v).replace('-', '−');

export const SETTINGS: Record<Setting, { name: string; icon: IconName; min: number; max: number; show(value: number): string }> = {
  temperature: { name: say('settings.temperature'), icon: 'temperature', min: -20, max: 40, show: (v) => `${degrees(v)}°` },
  light: { name: say('settings.light'), icon: 'light', min: 0, max: 100, show: (v) => `${v}%` },
  water: { name: say('settings.water'), icon: 'water', min: 0, max: 100, show: (v) => `${v}%` },
  humidity: { name: say('settings.humidity'), icon: 'humidity', min: 0, max: 100, show: (v) => `${v}%` },
  soil: { name: say('settings.soil'), icon: 'soil', min: 0, max: 4, show: (v) => SOILS[v] },
};
