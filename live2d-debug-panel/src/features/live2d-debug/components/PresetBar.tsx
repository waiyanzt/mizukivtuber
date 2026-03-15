import React, { useState, useCallback, useRef } from 'react';
import { Save, Download, Upload, RotateCcw, Copy, Trash2 } from 'lucide-react';
import { useDebugStore } from '../store/useDebugStore';
import { BUILT_IN_PRESETS } from '../presets/builtInPresets';
import { exportPresetToJson, downloadJson, importPresetFromJson } from '../utils/jsonExporter';
import type { Preset } from '../types/Preset';

export const PresetBar = React.memo(() => {
  const values = useDebugStore(s => s.values);
  const easingType = useDebugStore(s => s.easingType);
  const customPresets = useDebugStore(s => s.customPresets);
  const saveCustomPreset = useDebugStore(s => s.saveCustomPreset);
  const deleteCustomPreset = useDebugStore(s => s.deleteCustomPreset);
  const setPreviewPreset = useDebugStore(s => s.setPreviewPreset);
  const applyPreset = useDebugStore(s => s.applyPreset);
  const resetAll = useDebugStore(s => s.resetAll);

  const [presetName, setPresetName] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [resetConfirm, setResetConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets];

  const handlePresetClick = useCallback((preset: Preset) => {
    setPreviewPreset(preset);
  }, [setPreviewPreset]);

  const handlePresetDoubleClick = useCallback((preset: Preset) => {
    applyPreset(preset);
  }, [applyPreset]);

  const handleSave = useCallback(() => {
    const name = presetName.trim() || `Custom ${customPresets.length + 1}`;
    saveCustomPreset(name);
    setPresetName('');
  }, [presetName, customPresets.length, saveCustomPreset]);

  const handleCopyJson = useCallback(async () => {
    const json = exportPresetToJson({
      name: presetName || 'MyExpression',
      parameters: values,
      motion: {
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
      },
    });
    await navigator.clipboard.writeText(json);
  }, [values, easingType, presetName]);

  const handleExport = useCallback(() => {
    const json = exportPresetToJson({
      name: presetName || 'MyExpression',
      parameters: values,
      motion: {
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
      },
    });
    downloadJson(json, presetName || 'expression');
  }, [values, easingType, presetName]);

  const handleImport = useCallback(() => {
    const preset = importPresetFromJson(importText);
    if (preset) {
      applyPreset(preset);
      setShowImport(false);
      setImportText('');
    }
  }, [importText, applyPreset]);

  const handleFileImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const preset = importPresetFromJson(text);
      if (preset) applyPreset(preset);
    };
    reader.readAsText(file);
  }, [applyPreset]);

  return (
    <div className="bg-white border-b border-gray-200 shrink-0">
      <div className="flex items-center gap-2 px-3 py-2 flex-wrap">
        {/* Preset list */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-500">Preset:</span>
          <div className="flex flex-wrap gap-1 max-w-lg">
            {allPresets.map(preset => (
              <button
                key={preset.id}
                onClick={() => handlePresetClick(preset)}
                onDoubleClick={() => handlePresetDoubleClick(preset)}
                className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 hover:text-gray-900 transition-colors"
                title="Click to preview, double-click to apply"
              >
                {preset.name}
                {!preset.isBuiltIn && (
                  <span
                    className="ml-1 text-red-400 hover:text-red-600"
                    onClick={e => { e.stopPropagation(); setDeleteConfirm(preset.id); }}
                  >x</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* Save preset */}
          <input
            type="text"
            value={presetName}
            onChange={e => setPresetName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSave()}
            placeholder="Preset name..."
            className="text-xs bg-white text-gray-900 border border-gray-300 rounded px-2 py-1 w-28"
          />
          <button onClick={handleSave} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-blue-500 hover:bg-blue-600 text-white" title="Save preset">
            <Save size={12} /> Save
          </button>

          {/* Export actions */}
          <button onClick={handleCopyJson} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700" title="Copy JSON">
            <Copy size={12} /> Copy JSON
          </button>
          <button onClick={handleExport} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700" title="Export .json file">
            <Download size={12} /> Export
          </button>
          <button onClick={() => setShowImport(v => !v)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
            <Upload size={12} /> Import
          </button>
          <button
            onClick={() => setResetConfirm(true)}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-600"
            title="Reset all (R)"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      {/* Import panel */}
      {showImport && (
        <div className="px-3 py-2 border-t border-gray-200 flex gap-2 items-start">
          <textarea
            value={importText}
            onChange={e => setImportText(e.target.value)}
            placeholder="Paste JSON here..."
            className="flex-1 text-xs bg-white text-gray-900 border border-gray-300 rounded px-2 py-1 h-16 resize-none font-mono"
          />
          <div className="flex flex-col gap-1">
            <button onClick={handleImport} className="text-xs px-3 py-1 rounded bg-blue-500 hover:bg-blue-600 text-white">Import JSON</button>
            <button onClick={() => fileInputRef.current?.click()} className="text-xs px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">Open file...</button>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFileImport} />
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="px-3 py-2 border-t border-gray-200 flex items-center gap-3 bg-red-50">
          <span className="text-xs text-red-600">Delete this preset?</span>
          <button onClick={() => { deleteCustomPreset(deleteConfirm); setDeleteConfirm(null); }}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-red-500 hover:bg-red-600 text-white">
            <Trash2 size={10} /> Delete
          </button>
          <button onClick={() => setDeleteConfirm(null)} className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">Cancel</button>
        </div>
      )}

      {/* Reset confirm */}
      {resetConfirm && (
        <div className="px-3 py-2 border-t border-gray-200 flex items-center gap-3 bg-red-50">
          <span className="text-xs text-red-600">Reset all parameters to defaults?</span>
          <button onClick={() => { resetAll(); setResetConfirm(false); }}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-red-500 hover:bg-red-600 text-white">
            <RotateCcw size={10} /> Reset All
          </button>
          <button onClick={() => setResetConfirm(false)} className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700">Cancel</button>
        </div>
      )}
    </div>
  );
});
PresetBar.displayName = 'PresetBar';
