import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PARAMETER_DEFINITIONS, buildDefaultValues, type EasingType } from './parameterDefinitions';
import type { Preset } from '../types/Preset';
import type { Keyframe } from '../types/Keyframe';

interface DebugState {
  // Incremented each time applyPreset is called — used to trigger animated transitions
  presetTransitionKey: number;

  // Parameter values
  values: Record<string, number>;
  setValue: (id: string, value: number) => void;
  setValues: (values: Record<string, number>) => void;
  resetAll: () => void;

  // Linked pairs
  linkedPairs: Set<string>; // stores the "left" id of each linked pair
  toggleLink: (leftId: string) => void;
  isLinked: (leftId: string) => boolean;

  // EasingType (dropdown, separate from number sliders)
  easingType: EasingType;
  setEasingType: (type: EasingType) => void;

  // Presets
  customPresets: Preset[];
  saveCustomPreset: (name: string) => void;
  deleteCustomPreset: (id: string) => void;

  // Preview preset (single-click to preview, double-click to apply)
  previewPreset: Preset | null;
  setPreviewPreset: (preset: Preset | null) => void;
  applyPreset: (preset: Preset) => void;

  // Live/Frozen mode
  isLive: boolean;
  setIsLive: (v: boolean) => void;

  // Active tab
  activeTab: 'face' | 'body' | 'motion';
  setActiveTab: (tab: 'face' | 'body' | 'motion') => void;

  // Timeline
  keyframes: Keyframe[];
  addKeyframe: (time: number, label?: string) => void;
  removeKeyframe: (id: string) => void;
  updateKeyframeLabel: (id: string, label: string) => void;
  timelineDuration: number;
  setTimelineDuration: (d: number) => void;
  playheadTime: number;
  setPlayheadTime: (t: number) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  playbackSpeed: number;
  setPlaybackSpeed: (s: number) => void;
}

function buildMotionSnapshot(values: Record<string, number>, easingType: EasingType): Preset['motion'] {
  return {
    IdleAmplitude: values['IdleAmplitude'] ?? 0.3,
    IdleSpeed: values['IdleSpeed'] ?? 1,
    BlinkInterval: values['BlinkInterval'] ?? 4,
    BlinkSpeed: values['BlinkSpeed'] ?? 0.15,
    TransitionDuration: values['TransitionDuration'] ?? 0.5,
    EasingType: easingType,
    Overshoot: values['Overshoot'] ?? 0,
    Damping: values['Damping'] ?? 0.5,
    MicroJitter: values['MicroJitter'] ?? 0.02,
    MicroJitterSpeed: values['MicroJitterSpeed'] ?? 1,
    GazeWander: values['GazeWander'] ?? 0.1,
    GazeWanderSpeed: values['GazeWanderSpeed'] ?? 0.5,
  };
}

export const useDebugStore = create<DebugState>()(
  persist(
    (set, get) => ({
      values: buildDefaultValues(),
      setValue: (id, value) => {
        set(state => {
          const next = { ...state.values, [id]: value };
          // Handle linked pairs
          const def = PARAMETER_DEFINITIONS.find(p => p.id === id);
          if (def?.linkedWith) {
            const leftId = def.linkedWith < id ? def.linkedWith : id;
            if (state.linkedPairs.has(leftId)) {
              next[def.linkedWith] = value;
            }
          }
          return { values: next };
        });
      },
      setValues: (values) => set(state => ({ values: { ...state.values, ...values } })),
      resetAll: () => set({ values: buildDefaultValues(), easingType: 'easeOut' }),

      linkedPairs: new Set<string>(),
      toggleLink: (leftId) => set(state => {
        const next = new Set(state.linkedPairs);
        if (next.has(leftId)) next.delete(leftId);
        else next.add(leftId);
        return { linkedPairs: next };
      }),
      isLinked: (leftId) => get().linkedPairs.has(leftId),

      easingType: 'easeOut',
      setEasingType: (type) => set({ easingType: type }),

      customPresets: [],
      saveCustomPreset: (name) => {
        const { values, easingType } = get();
        const preset: Preset = {
          id: crypto.randomUUID(),
          name,
          timestamp: new Date().toISOString(),
          parameters: { ...values },
          motion: buildMotionSnapshot(values, easingType),
        };
        set(state => ({ customPresets: [...state.customPresets, preset] }));
      },
      deleteCustomPreset: (id) => set(state => ({ customPresets: state.customPresets.filter(p => p.id !== id) })),

      presetTransitionKey: 0,

      previewPreset: null,
      setPreviewPreset: (preset) => set({ previewPreset: preset }),
      applyPreset: (preset) => {
        set(state => ({
          values: { ...buildDefaultValues(), ...preset.parameters },
          easingType: (preset.motion.EasingType as EasingType) ?? 'easeOut',
          previewPreset: null,
          presetTransitionKey: state.presetTransitionKey + 1,
        }));
      },

      isLive: true,
      setIsLive: (v) => set({ isLive: v }),

      activeTab: 'face',
      setActiveTab: (tab) => set({ activeTab: tab }),

      keyframes: [],
      addKeyframe: (time, label) => {
        const { values, easingType } = get();
        const kf: Keyframe = {
          id: crypto.randomUUID(),
          time,
          label: label ?? `KF ${get().keyframes.length + 1}`,
          parameters: { ...values },
          easing: easingType,
        };
        set(state => ({
          keyframes: [...state.keyframes, kf].sort((a, b) => a.time - b.time),
        }));
      },
      removeKeyframe: (id) => set(state => ({ keyframes: state.keyframes.filter(k => k.id !== id) })),
      updateKeyframeLabel: (id, label) => set(state => ({
        keyframes: state.keyframes.map(k => k.id === id ? { ...k, label } : k),
      })),
      timelineDuration: 5,
      setTimelineDuration: (d) => set({ timelineDuration: d }),
      playheadTime: 0,
      setPlayheadTime: (t) => set({ playheadTime: t }),
      isPlaying: false,
      setIsPlaying: (playing) => set({ isPlaying: playing }),
      playbackSpeed: 1,
      setPlaybackSpeed: (s) => set({ playbackSpeed: s }),
    }),
    {
      name: 'live2d-debug-panel',
      partialize: (state) => ({ customPresets: state.customPresets }),
    }
  )
);
