import React, { useCallback, useRef, useEffect } from 'react';
import { Play, Pause, Plus, Trash2 } from 'lucide-react';
import { useDebugStore } from '../store/useDebugStore';
import { easingMap, lerp } from '../utils/easingFunctions';

const SPEEDS = [0.25, 0.5, 1, 2];

export const ExpressionTimeline = React.memo(() => {
  const keyframes = useDebugStore(s => s.keyframes);
  const addKeyframe = useDebugStore(s => s.addKeyframe);
  const removeKeyframe = useDebugStore(s => s.removeKeyframe);
  const timelineDuration = useDebugStore(s => s.timelineDuration);
  const setTimelineDuration = useDebugStore(s => s.setTimelineDuration);
  const playheadTime = useDebugStore(s => s.playheadTime);
  const setPlayheadTime = useDebugStore(s => s.setPlayheadTime);
  const isPlaying = useDebugStore(s => s.isPlaying);
  const setIsPlaying = useDebugStore(s => s.setIsPlaying);
  const playbackSpeed = useDebugStore(s => s.playbackSpeed);
  const setPlaybackSpeed = useDebugStore(s => s.setPlaybackSpeed);
  const setValues = useDebugStore(s => s.setValues);

  const trackRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const playheadRef = useRef(playheadTime);
  playheadRef.current = playheadTime;

  // Animation loop
  useEffect(() => {
    if (!isPlaying || keyframes.length < 2) return;
    const animate = (timestamp: number) => {
      if (lastTimeRef.current === null) lastTimeRef.current = timestamp;
      const delta = (timestamp - lastTimeRef.current) / 1000 * playbackSpeed;
      lastTimeRef.current = timestamp;
      let newTime = playheadRef.current + delta;
      if (newTime >= timelineDuration) {
        newTime = 0;
      }
      setPlayheadTime(newTime);
      // Interpolate parameters between keyframes
      const sorted = [...keyframes].sort((a, b) => a.time - b.time);
      let kfA = sorted[0], kfB = sorted[sorted.length - 1];
      for (let i = 0; i < sorted.length - 1; i++) {
        if (sorted[i].time <= newTime && sorted[i + 1].time >= newTime) {
          kfA = sorted[i]; kfB = sorted[i + 1]; break;
        }
      }
      if (kfA && kfB && kfA !== kfB) {
        const segDuration = kfB.time - kfA.time;
        const t = segDuration > 0 ? (newTime - kfA.time) / segDuration : 0;
        const easeFn = easingMap[kfA.easing] ?? easingMap['easeOut']!;
        const et = easeFn(Math.max(0, Math.min(1, t)));
        const interpolated: Record<string, number> = {};
        for (const id of Object.keys(kfA.parameters)) {
          const a = kfA.parameters[id] ?? 0;
          const b = kfB.parameters[id] ?? 0;
          interpolated[id] = lerp(a, b, et);
        }
        setValues(interpolated);
      }
      animRef.current = requestAnimationFrame(animate);
    };
    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current !== null) cancelAnimationFrame(animRef.current);
      lastTimeRef.current = null;
    };
  }, [isPlaying, keyframes, timelineDuration, playbackSpeed, setPlayheadTime, setValues]);

  const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const time = (x / rect.width) * timelineDuration;
    setPlayheadTime(Math.max(0, Math.min(timelineDuration, time)));
  }, [timelineDuration, setPlayheadTime]);

  const handleAddKeyframe = useCallback(() => {
    addKeyframe(playheadTime);
  }, [addKeyframe, playheadTime]);

  const togglePlay = useCallback(() => setIsPlaying(!isPlaying), [isPlaying, setIsPlaying]);

  // Space key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [togglePlay]);

  const playheadPct = timelineDuration > 0 ? (playheadTime / timelineDuration) * 100 : 0;

  return (
    <div className="bg-white border-t border-gray-200 px-3 py-2 shrink-0">
      {/* Controls row */}
      <div className="flex items-center gap-3 mb-2">
        <button onClick={togglePlay} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <button onClick={handleAddKeyframe} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-600">
          <Plus size={12} /> Add KF
        </button>

        {/* Speed */}
        <div className="flex items-center gap-1">
          {SPEEDS.map(s => (
            <button key={s} onClick={() => setPlaybackSpeed(s)}
              className={`text-xs px-1.5 py-0.5 rounded ${playbackSpeed === s ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500 hover:text-gray-700'}`}>
              {s}x
            </button>
          ))}
        </div>

        {/* Duration */}
        <div className="flex items-center gap-1 ml-auto">
          <span className="text-xs text-gray-500">Duration:</span>
          <input
            type="number"
            min={1} max={10} step={0.5}
            value={timelineDuration}
            onChange={e => setTimelineDuration(parseFloat(e.target.value))}
            className="w-14 text-xs bg-white text-gray-900 border border-gray-300 rounded px-1 py-0.5 text-center"
          />
          <span className="text-xs text-gray-500">s</span>
        </div>

        <span className="text-xs text-gray-500 tabular-nums">{playheadTime.toFixed(2)}s</span>
      </div>

      {/* Track */}
      <div
        ref={trackRef}
        className="relative h-10 bg-gray-50 rounded cursor-pointer border border-gray-200 overflow-hidden"
        onClick={handleTrackClick}
      >
        {/* Tick marks */}
        {Array.from({ length: Math.floor(timelineDuration) + 1 }, (_, i) => (
          <div key={i} className="absolute top-0 bottom-0 border-l border-gray-200 flex items-end pb-0.5"
            style={{ left: `${(i / timelineDuration) * 100}%` }}>
            <span className="text-[9px] text-gray-400 ml-0.5">{i}s</span>
          </div>
        ))}

        {/* Keyframes */}
        {keyframes.map(kf => (
          <div
            key={kf.id}
            className="absolute top-0 bottom-0 w-0.5 bg-blue-400 cursor-pointer group"
            style={{ left: `${(kf.time / timelineDuration) * 100}%` }}
          >
            <div className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-sm bg-blue-400 group-hover:bg-blue-500" />
            <div className="absolute top-4 left-2 text-[9px] text-blue-500 whitespace-nowrap pointer-events-none">{kf.label}</div>
            <button
              onClick={e => { e.stopPropagation(); removeKeyframe(kf.id); }}
              className="absolute bottom-1 left-1/2 -translate-x-1/2 hidden group-hover:block text-red-400 hover:text-red-600"
            >
              <Trash2 size={8} />
            </button>
          </div>
        ))}

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-red-400 pointer-events-none z-10"
          style={{ left: `${playheadPct}%` }}
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-[6px] border-transparent border-t-red-400" />
        </div>
      </div>
    </div>
  );
});
ExpressionTimeline.displayName = 'ExpressionTimeline';
