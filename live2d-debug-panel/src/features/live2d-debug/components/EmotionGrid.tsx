import React, { useCallback } from 'react';
import { BUILT_IN_PRESETS } from '../presets/builtInPresets';
import { useDebugStore } from '../store/useDebugStore';

// Show 9 emotion tiles
const EMOTION_PRESETS = [
  'Happy', 'Sad', 'Angry',
  'Surprised', 'Thinking', 'Sleepy',
  'Wink Left', 'Talking Idle', 'Neutral',
];

const EMOTION_COLORS: Record<string, string> = {
  'Happy': 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100',
  'Sad': 'bg-blue-50 border-blue-200 hover:bg-blue-100',
  'Angry': 'bg-red-50 border-red-200 hover:bg-red-100',
  'Surprised': 'bg-purple-50 border-purple-200 hover:bg-purple-100',
  'Thinking': 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  'Sleepy': 'bg-gray-50 border-gray-200 hover:bg-gray-100',
  'Wink Left': 'bg-pink-50 border-pink-200 hover:bg-pink-100',
  'Talking Idle': 'bg-green-50 border-green-200 hover:bg-green-100',
  'Neutral': 'bg-white border-gray-200 hover:bg-gray-50',
};

const EMOTION_ICONS: Record<string, string> = {
  'Happy': '😊', 'Sad': '😢', 'Angry': '😠',
  'Surprised': '😲', 'Thinking': '🤔', 'Sleepy': '😴',
  'Wink Left': '😉', 'Talking Idle': '💬', 'Neutral': '😐',
};

export const EmotionGrid = React.memo(() => {
  const applyPreset = useDebugStore(s => s.applyPreset);

  const handleClick = useCallback((name: string) => {
    const preset = BUILT_IN_PRESETS.find(p => p.name === name);
    if (preset) applyPreset(preset);
  }, [applyPreset]);

  return (
    <div className="flex flex-col h-full p-3">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 shrink-0">Emotion Test</p>
      <div className="grid grid-cols-1 gap-2">
        {EMOTION_PRESETS.map(name => (
          <button
            key={name}
            onClick={() => handleClick(name)}
            className={`flex items-center gap-3 px-3 py-3 border rounded-lg text-xs font-medium text-gray-700 transition-colors cursor-pointer w-full ${EMOTION_COLORS[name] ?? 'bg-white border-gray-200 hover:bg-gray-50'}`}
          >
            <span className="text-2xl shrink-0">{EMOTION_ICONS[name] ?? '😐'}</span>
            <span className="text-gray-700 font-medium">{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
});
EmotionGrid.displayName = 'EmotionGrid';
