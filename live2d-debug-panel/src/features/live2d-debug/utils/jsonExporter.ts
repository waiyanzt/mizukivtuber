import type { Preset } from '../types/Preset';
import { buildDefaultValues } from '../store/parameterDefinitions';

export function exportPresetToJson(preset: Partial<Preset> & { name: string; parameters: Record<string, number>; motion: Preset['motion'] }): string {
  const data = {
    name: preset.name,
    timestamp: new Date().toISOString(),
    parameters: preset.parameters,
    motion: preset.motion,
  };
  return JSON.stringify(data, null, 2);
}

export function downloadJson(json: string, filename: string) {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importPresetFromJson(json: string): Preset | null {
  try {
    const data = JSON.parse(json);
    const defaults = buildDefaultValues();
    return {
      id: crypto.randomUUID(),
      name: data.name ?? 'Imported',
      timestamp: data.timestamp ?? new Date().toISOString(),
      parameters: { ...defaults, ...(data.parameters ?? {}) },
      motion: data.motion ?? {},
    };
  } catch {
    return null;
  }
}
