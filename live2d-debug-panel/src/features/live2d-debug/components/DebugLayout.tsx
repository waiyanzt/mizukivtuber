import React from 'react';
import { PreviewPanel } from './PreviewPanel';
import { SliderPanel } from './SliderPanel';
import { PresetBar } from './PresetBar';
import { ExpressionTimeline } from './ExpressionTimeline';
import { EmotionGrid } from './EmotionGrid';

export const DebugLayout = React.memo(() => {
  return (
    <div className="flex flex-col h-screen bg-white text-gray-900 overflow-hidden">
      <PresetBar />
      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* LEFT — parameters (narrow) */}
        <div className="w-[26%] border-r border-gray-200 overflow-hidden bg-gray-50 shrink-0">
          <SliderPanel />
        </div>
        {/* MIDDLE — Live2D model */}
        <div className="flex-1 border-r border-gray-200 overflow-hidden">
          <PreviewPanel />
        </div>
        {/* RIGHT — emotion grid */}
        <div className="w-[24%] overflow-y-auto bg-white shrink-0">
          <EmotionGrid />
        </div>
      </div>
      <ExpressionTimeline />
    </div>
  );
});
DebugLayout.displayName = 'DebugLayout';
