import { DebugLayout } from '../../features/live2d-debug/components/DebugLayout';
import { useEffect } from 'react';
import { useDebugStore } from '../../features/live2d-debug/store/useDebugStore';

export default function ExpressionsDebugPage() {
  const resetAll = useDebugStore(s => s.resetAll);
  const saveCustomPreset = useDebugStore(s => s.saveCustomPreset);
  const setIsPlaying = useDebugStore(s => s.setIsPlaying);
  const isPlaying = useDebugStore(s => s.isPlaying);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'r' || e.key === 'R') {
        resetAll();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const name = prompt('Preset name:');
        if (name) saveCustomPreset(name);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [resetAll, saveCustomPreset, setIsPlaying, isPlaying]);

  return <DebugLayout />;
}
