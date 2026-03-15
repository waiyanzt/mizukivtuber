import { buildDefaultValues } from '../store/parameterDefinitions';
import type { Preset } from '../types/Preset';

const defaults = buildDefaultValues();

function makePreset(name: string, overrides: Partial<Record<string, number>>): Preset {
  return {
    id: `builtin-${name.toLowerCase().replace(/\s+/g, '-')}`,
    name,
    timestamp: '2026-01-01T00:00:00Z',
    parameters: { ...defaults, ...overrides } as Record<string, number>,
    motion: {
      IdleAmplitude: defaults['IdleAmplitude'] ?? 0.3,
      IdleSpeed: defaults['IdleSpeed'] ?? 1,
      BlinkInterval: defaults['BlinkInterval'] ?? 4,
      BlinkSpeed: defaults['BlinkSpeed'] ?? 0.15,
      TransitionDuration: 0.5,
      EasingType: 'easeOut',
      Overshoot: 0,
      Damping: 0.5,
      MicroJitter: 0.02,
      MicroJitterSpeed: 1,
      GazeWander: 0.1,
      GazeWanderSpeed: 0.5,
    },
    isBuiltIn: true,
  };
}

export const BUILT_IN_PRESETS: Preset[] = [
  makePreset('Neutral', {}),
  makePreset('Happy', {
    ParamEyeLOpen: 0.85, ParamEyeROpen: 0.85,
    ParamEyeLSmile: 0.7, ParamEyeRSmile: 0.7,
    ParamMouthForm: 0.8, ParamBrowLY: 0.3, ParamBrowRY: 0.3,
    ParamBodyAngleZ: 3, ParamCheek: 0.3,
  }),
  makePreset('Sad', {
    ParamEyeLOpen: 0.7, ParamEyeROpen: 0.7,
    ParamMouthForm: -0.7,
    ParamBrowLAngle: -0.6, ParamBrowRAngle: -0.6,
    ParamBrowLY: -0.2, ParamBrowRY: -0.2,
    ParamAngleY: -5,
  }),
  makePreset('Angry', {
    ParamBrowLAngle: -0.9, ParamBrowRAngle: -0.9,
    ParamBrowLY: -0.5, ParamBrowRY: -0.5,
    ParamMouthForm: -0.3,
    ParamFaceTense: 0.8,
    ParamBodyAngleY: -5,
  }),
  makePreset('Surprised', {
    ParamEyeLOpen: 1.0, ParamEyeROpen: 1.0,
    ParamPupilScale: 1.3,
    ParamMouthOpenY: 0.6, ParamMouthForm: 0.2,
    ParamBrowLY: 0.8, ParamBrowRY: 0.8,
    ParamAngleY: 5,
  }),
  makePreset('Wink Left', {
    ParamEyeLOpen: 0.0,
    ParamEyeROpen: 1.0,
    ParamMouthForm: 0.4,
    ParamBrowLY: -0.2,
  }),
  makePreset('Thinking', {
    ParamEyeBallX: -0.6, ParamEyeBallY: 0.4,
    ParamBrowLY: 0.5,
    ParamBrowRY: -0.1,
    ParamMouthForm: 0.2,
    ParamAngleZ: 5,
  }),
  makePreset('Talking Idle', {
    ParamMouthOpenY: 0.4, ParamLipSync: 0.6,
    ParamBodyAngleX: 2,
    ParamBreath: 0.5,
  }),
  makePreset('Sleepy', {
    ParamEyeLOpen: 0.2, ParamEyeROpen: 0.2,
    ParamBrowLY: -0.3, ParamBrowRY: -0.3,
    ParamAngleZ: 8, ParamAngleY: -5,
    ParamBreath: 0.3,
    ParamBodyAngleZ: 5,
  }),
];
