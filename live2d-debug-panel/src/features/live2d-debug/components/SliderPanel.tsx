import React from 'react';
import { useDebugStore } from '../store/useDebugStore';
import { PARAMETER_DEFINITIONS } from '../store/parameterDefinitions';
import { SliderRow } from './SliderRow';
import { detectConflicts } from '../utils/conflictDetector';

// Divider IDs — inserted after last param in each logical group
const GROUP_DIVIDERS = new Set([
  'ParamPupilScale',    // after eyes
  'ParamBrowRForm',     // after brows
  'ParamMouthPuff',     // after mouth
  'ParamFaceTense',     // after face general
  'ParamBreath',        // after upper body
  'ParamHandR',         // after arms/hands
  'ParamHairFluffy',    // after hair
]);

export const SliderPanel = React.memo(() => {
  const isLive = useDebugStore(s => s.isLive);
  const setIsLive = useDebugStore(s => s.setIsLive);
  const values = useDebugStore(s => s.values);

  const conflicts = detectConflicts(values);
  const conflictIds = conflicts.flatMap(c => c.paramIds);

  return (
    <div className="flex flex-col h-full">
      {/* LIVE/FROZEN toggle */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-200 shrink-0 bg-white">
        <button
          onClick={() => setIsLive(true)}
          className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded font-medium transition-colors ${
            isLive
              ? 'bg-red-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {isLive && <span className="w-2 h-2 rounded-full bg-white animate-pulse inline-block" />}
          LIVE
        </button>
        <button
          onClick={() => setIsLive(false)}
          className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded font-medium transition-colors ${
            !isLive
              ? 'bg-gray-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          FROZEN
        </button>
        <span className="ml-auto text-xs text-gray-400">
          {isLive ? 'Sliders follow model' : 'Manual control'}
        </span>
      </div>

      {/* Conflict warnings */}
      {conflicts.length > 0 && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 shrink-0">
          {conflicts.map((c, i) => (
            <p key={i} className="text-xs text-amber-700">⚠ {c.message}</p>
          ))}
        </div>
      )}

      {/* ALL params — flat scrollable list */}
      <div className="flex-1 overflow-y-auto py-1">
        {PARAMETER_DEFINITIONS.map(param => (
          <React.Fragment key={param.id}>
            <SliderRow param={param} conflictIds={conflictIds} isLive={isLive} />
            {GROUP_DIVIDERS.has(param.id) && (
              <hr className="my-1 mx-2 border-gray-200" />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
});
SliderPanel.displayName = 'SliderPanel';
