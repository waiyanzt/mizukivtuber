import React, { useState, useCallback, useRef, useEffect } from 'react';
import type { ParameterDef } from '../types/ParameterDef';
import { useDebugStore } from '../store/useDebugStore';
import { isExtremeValue } from '../utils/conflictDetector';
import { registerParamRefs, unregisterParamRefs, setDragging } from '../store/liveParamSync';

interface Props {
  param: ParameterDef;
  conflictIds: string[];
  isLive: boolean;
}

export const SliderRow = React.memo(({ param, conflictIds, isLive }: Props) => {
  const value = useDebugStore(s => s.values[param.id] ?? param.default);
  const setValue = useDebugStore(s => s.setValue);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const valueDisplayRef = useRef<HTMLButtonElement>(null);

  // Register refs for live DOM updates
  useEffect(() => {
    registerParamRefs(param.id, {
      sliderEl: sliderRef.current,
      valueEl: valueDisplayRef.current,
    });
    return () => unregisterParamRefs(param.id);
  }, [param.id]);

  // Update refs when elements mount/change
  useEffect(() => {
    const entry = { sliderEl: sliderRef.current, valueEl: valueDisplayRef.current };
    registerParamRefs(param.id, entry);
  });

  const handleSliderChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(param.id, parseFloat(e.target.value));
  }, [param.id, setValue]);

  const handleMouseDown = useCallback(() => setDragging(param.id, true), [param.id]);
  const handleMouseUp = useCallback(() => setDragging(param.id, false), [param.id]);

  const handleValueClick = useCallback(() => {
    setEditing(true);
    setEditText(value.toFixed(param.step < 0.1 ? 2 : 1));
    setTimeout(() => inputRef.current?.select(), 10);
  }, [value, param.step]);

  const handleValueBlur = useCallback(() => {
    const parsed = parseFloat(editText);
    if (!isNaN(parsed)) {
      setValue(param.id, Math.min(param.max, Math.max(param.min, parsed)));
    }
    setEditing(false);
  }, [editText, param, setValue]);

  const handleValueKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    if (e.key === 'Escape') setEditing(false);
  }, []);

  const extreme = isExtremeValue(param.id, value, param.min, param.max);
  const hasConflict = conflictIds.includes(param.id);

  return (
    <div className="flex items-center gap-2 py-0.5 px-2 hover:bg-gray-100 group">
      {/* Label */}
      <span
        className="w-[130px] text-[13px] text-gray-700 truncate shrink-0 font-medium"
        style={{ minWidth: 130 }}
        title={param.description}
      >
        {param.label}
      </span>

      {/* Slider */}
      <input
        ref={sliderRef}
        type="range"
        min={param.min}
        max={param.max}
        step={param.step}
        defaultValue={value}
        onChange={handleSliderChange}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onTouchStart={handleMouseDown}
        onTouchEnd={handleMouseUp}
        className={`flex-1 cursor-pointer ${isLive ? 'live-driven' : ''}`}
      />

      {/* Value display / edit */}
      <div className="w-[50px] shrink-0">
        {editing ? (
          <input
            ref={inputRef}
            type="text"
            value={editText}
            onChange={e => setEditText(e.target.value)}
            onBlur={handleValueBlur}
            onKeyDown={handleValueKeyDown}
            className="w-full text-[13px] text-right bg-white border border-blue-400 rounded px-1 py-0.5 font-mono outline-none"
          />
        ) : (
          <button
            ref={valueDisplayRef}
            onClick={handleValueClick}
            className="w-full text-[13px] text-right text-gray-900 hover:text-blue-600 font-mono tabular-nums"
            title="Click to edit"
          >
            {value.toFixed(2)}
          </button>
        )}
      </div>

      {/* Conflict/extreme indicator */}
      <div className="w-3 shrink-0">
        {hasConflict && <span className="w-2 h-2 rounded-full bg-amber-400 block" title="Conflict" />}
        {!hasConflict && extreme && <span className="w-2 h-2 rounded-full bg-orange-400 block" title="Extreme value" />}
      </div>
    </div>
  );
});
SliderRow.displayName = 'SliderRow';
