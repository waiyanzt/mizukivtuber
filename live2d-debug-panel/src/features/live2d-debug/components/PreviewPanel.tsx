import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useDebugStore } from '../store/useDebugStore';
import { PARAMETER_DEFINITIONS } from '../store/parameterDefinitions';
import { pushLiveValues } from '../store/liveParamSync';
import { lerp, easingMap } from '../utils/easingFunctions';

declare global {
  interface Window { PIXI: any; }
}

const MODEL_PATH = '/models/Mizuki/mizuki.model3.json';

const MOTION_PARAM_IDS = new Set([
  'IdleAmplitude', 'IdleSpeed', 'BlinkInterval', 'BlinkSpeed',
  'TransitionDuration', 'Overshoot', 'Damping', 'MicroJitter',
  'MicroJitterSpeed', 'GazeWander', 'GazeWanderSpeed',
]);

const ZOOM_MIN  = 1.0;
const ZOOM_MAX  = 5.0;

function waitForSize(el: HTMLElement): Promise<{ w: number; h: number }> {
  return new Promise(resolve => {
    const check = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w > 0 && h > 0) { resolve({ w, h }); return; }
      requestAnimationFrame(check);
    };
    check();
  });
}

export const PreviewPanel = React.memo(() => {
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef       = useRef<any>(null);
  const modelRef     = useRef<any>(null);
  const roRef        = useRef<ResizeObserver | null>(null);
  const rafRef       = useRef<number>(0);

  // Zoom / pan state — all in refs to avoid re-render on every frame
  const baseFitScale = useRef(1);
  const zoomRef      = useRef(1);
  const panX         = useRef(0);
  const panY         = useRef(0);

  // Drag tracking
  const dragStart    = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const didDrag      = useRef(false);

  const [modelStatus, setModelStatus] = useState<'loading' | 'loaded' | 'error' | 'no-pixi'>('loading');
  const [errorMsg,    setErrorMsg]    = useState('');
  const [zoomDisplay, setZoomDisplay] = useState(1);    // drives toolbar text only

  const values = useDebugStore(s => s.values);
  const isLive = useDebugStore(s => s.isLive);
  const easingType = useDebugStore(s => s.easingType);
  const presetTransitionKey = useDebugStore(s => s.presetTransitionKey);

  const isTransitioningRef = useRef(false);
  const transitionRafRef   = useRef(0);

  // ── Core: write current zoom+pan onto the model ───────────────────────────
  const applyTransform = useCallback(() => {
    const model = modelRef.current;
    const app   = appRef.current;
    if (!model || !app) return;
    model.scale.set(baseFitScale.current * zoomRef.current);
    model.x = app.screen.width  / 2 + panX.current;
    model.y = app.screen.height / 2 + panY.current;
  }, []);

  // Zoom centred on a canvas point (px, py)
  const zoomTo = useCallback((px: number, py: number, newZoom: number) => {
    const app = appRef.current;
    if (!app) return;
    newZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, newZoom));

    const cx = app.screen.width  / 2;
    const cy = app.screen.height / 2;

    // Point under cursor in model-local space (before zoom)
    const oldScale = baseFitScale.current * zoomRef.current;
    const mX = (px - cx - panX.current) / oldScale;
    const mY = (py - cy - panY.current) / oldScale;

    // Adjust pan so that model-local point stays under cursor after zoom
    const newScale = baseFitScale.current * newZoom;
    panX.current = px - cx - mX * newScale;
    panY.current = py - cy - mY * newScale;
    zoomRef.current = newZoom;
    setZoomDisplay(newZoom);
    applyTransform();
  }, [applyTransform]);

  const resetView = useCallback(() => {
    panX.current = 0;
    panY.current = 0;
    zoomRef.current = 1;
    setZoomDisplay(1);
    applyTransform();
  }, [applyTransform]);

  // ── Load model ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    if (!window.PIXI) {
      setModelStatus('no-pixi');
      setErrorMsg('Cubism SDK not loaded. Check CDN scripts in index.html.');
      return;
    }

    let cancelled = false;

    const init = async () => {
      try {
        const container = containerRef.current!;
        const { w, h } = await waitForSize(container);
        if (cancelled) return;

        const { Live2DModel } = window.PIXI.live2d;

        const app = new window.PIXI.Application({
          view: canvasRef.current!,
          autoStart: true,
          backgroundColor: 0xFFFFFF,
          width: w, height: h,
          antialias: true,
          resolution: window.devicePixelRatio || 1,
        });
        appRef.current = app;

        const model = await Live2DModel.from(MODEL_PATH, { autoInteract: false });
        if (cancelled) { model.destroy(); app.destroy(); return; }

        app.stage.addChild(model);
        modelRef.current = model;
        model.anchor.set(0.5, 0.5);

        const refit = () => {
          if (!model || !app) return;
          const origW: number = (model.internalModel as any)?.originalWidth  ?? 1000;
          const origH: number = (model.internalModel as any)?.originalHeight ?? 1000;
          baseFitScale.current = Math.min(
            app.screen.width  / origW,
            app.screen.height / origH,
          ) * 0.9;
          applyTransform();
        };

        refit();

        const ro = new ResizeObserver(entries => {
          const rect = entries[0]?.contentRect;
          if (!rect || rect.width === 0 || rect.height === 0) return;
          app.renderer.resize(rect.width, rect.height);
          refit();
        });
        ro.observe(container);
        roRef.current = ro;

        setModelStatus('loaded');
      } catch (e: any) {
        if (!cancelled) {
          setModelStatus('error');
          setErrorMsg(e?.message ?? 'Failed to load model');
        }
      }
    };

    init();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      roRef.current?.disconnect();
      roRef.current = null;
      if (modelRef.current) { modelRef.current.destroy(); modelRef.current = null; }
      if (appRef.current)   { appRef.current.destroy(false); appRef.current = null; }
    };
  }, [applyTransform]);

  // ── Scroll-wheel zoom centred on cursor ───────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect  = el.getBoundingClientRect();
      const px    = e.clientX - rect.left;
      const py    = e.clientY - rect.top;
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      zoomTo(px, py, +(zoomRef.current + delta).toFixed(2));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomTo]);

  // ── Click: zoom 2× centred on point / Drag to pan ────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      dragStart.current = {
        x: e.clientX, y: e.clientY,
        px: panX.current, py: panY.current,
      };
      didDrag.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!dragStart.current) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      if (!didDrag.current && Math.hypot(dx, dy) > 4) didDrag.current = true;
      if (didDrag.current) {
        panX.current = dragStart.current.px + dx;
        panY.current = dragStart.current.py + dy;
        applyTransform();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!dragStart.current) return; // mousedown didn't originate on the canvas
      if (!didDrag.current && zoomRef.current <= 1.01) {
        // Single click at 1× → zoom 2× centred on cursor
        const r = el.getBoundingClientRect();
        zoomTo(e.clientX - r.left, e.clientY - r.top, 2.0);
      }
      dragStart.current = null;
    };

    const onDblClick = () => resetView();

    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup',   onMouseUp);
    el.addEventListener('dblclick', onDblClick);
    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup',   onMouseUp);
      el.removeEventListener('dblclick', onDblClick);
    };
  }, [zoomTo, resetView, applyTransform]);

  // ── Esc to reset ──────────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') resetView(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resetView]);

  // ── Animated transition when a preset is applied ──────────────────────────
  // NOTE: must be declared BEFORE the slider effect so it runs first and can
  // set isTransitioningRef before the slider effect checks it.
  useEffect(() => {
    if (presetTransitionKey === 0) return; // initial mount — no animation needed
    const core = modelRef.current?.internalModel?.coreModel;
    if (!core) return;

    // Capture current core values as the animation start point
    const from: Record<string, number> = {};
    PARAMETER_DEFINITIONS.forEach(p => {
      if (!MOTION_PARAM_IDS.has(p.id)) {
        try { from[p.id] = core.getParameterValueById(p.id) ?? p.default; } catch { from[p.id] = p.default; }
      }
    });

    const duration = (values['TransitionDuration'] ?? 0.5) * 1000;
    const easingFn = easingMap[easingType] ?? easingMap['easeOut'];
    const startTime = performance.now();

    isTransitioningRef.current = true;
    cancelAnimationFrame(transitionRafRef.current);

    const animate = () => {
      const c = modelRef.current?.internalModel?.coreModel;
      if (!c) { isTransitioningRef.current = false; return; }
      const t = Math.min((performance.now() - startTime) / duration, 1);
      const easedT = easingFn(t);
      PARAMETER_DEFINITIONS.forEach(p => {
        if (!MOTION_PARAM_IDS.has(p.id)) {
          try { c.setParameterValueById(p.id, lerp(from[p.id] ?? p.default, values[p.id] ?? p.default, easedT)); } catch {}
        }
      });
      if (t < 1) {
        transitionRafRef.current = requestAnimationFrame(animate);
      } else {
        isTransitioningRef.current = false;
      }
    };

    transitionRafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(transitionRafRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetTransitionKey]); // intentional: values/easingType captured via closure at transition start

  // ── Apply slider values to model instantly (skips during preset transition) ─
  useEffect(() => {
    if (isTransitioningRef.current) return;
    const core = modelRef.current?.internalModel?.coreModel;
    if (!core) return;
    PARAMETER_DEFINITIONS.forEach(p => {
      if (!MOTION_PARAM_IDS.has(p.id)) {
        try { core.setParameterValueById(p.id, values[p.id] ?? p.default); } catch {}
      }
    });
  }, [values]);

  // ── Live readback RAF loop ────────────────────────────────────────────────
  useEffect(() => {
    if (!isLive) { cancelAnimationFrame(rafRef.current); return; }
    const loop = () => {
      const core = modelRef.current?.internalModel?.coreModel;
      if (core) {
        const liveValues: Record<string, number> = {};
        PARAMETER_DEFINITIONS.forEach(p => {
          if (!MOTION_PARAM_IDS.has(p.id)) {
            try {
              const v = core.getParameterValueById(p.id);
              if (v !== undefined && v !== null) liveValues[p.id] = v;
            } catch {}
          }
        });
        pushLiveValues(liveValues);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isLive]);

  const isZoomed    = zoomDisplay > 1.01;
  const zoomLabel   = zoomDisplay.toFixed(1) + '×';
  const cursorStyle = isZoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in';

  return (
    <div ref={containerRef} className={`relative w-full h-full bg-white ${cursorStyle}`}>
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Zoom toolbar — bottom-centre, always visible once loaded */}
      {modelStatus === 'loaded' && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white/90 border border-gray-200 rounded-full shadow px-3 py-1.5 backdrop-blur-sm select-none text-xs">
          <button
            onClick={() => { const rect = containerRef.current!.getBoundingClientRect(); zoomTo(rect.width/2, rect.height/2, zoomRef.current - 0.5); }}
            className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full font-bold"
            title="Zoom out (scroll or −)"
          >−</button>

          <button
            onClick={resetView}
            title="Reset zoom (double-click canvas or Esc)"
            className={`min-w-[38px] text-center font-mono font-medium px-1 rounded hover:bg-gray-100 transition-colors ${isZoomed ? 'text-blue-600' : 'text-gray-500'}`}
          >
            {zoomLabel}
          </button>

          <button
            onClick={() => { const rect = containerRef.current!.getBoundingClientRect(); zoomTo(rect.width/2, rect.height/2, zoomRef.current + 0.5); }}
            className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full font-bold"
            title="Zoom in (scroll or +)"
          >+</button>

          {isZoomed && (
            <button
              onClick={resetView}
              className="ml-1 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full px-1.5 py-0.5"
              title="Exit zoom (Esc)"
            >✕</button>
          )}
        </div>
      )}

      {/* Hint — shown only at 1× when model is loaded */}
      {modelStatus === 'loaded' && !isZoomed && (
        <div className="absolute top-2 right-2 text-[10px] text-gray-400 bg-white/70 rounded px-1.5 py-0.5 pointer-events-none select-none">
          click to zoom · scroll · drag · dbl-click to reset
        </div>
      )}

      {modelStatus === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-white">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-500">Loading Mizuki...</p>
            <p className="text-xs text-gray-400 mt-1">Requires main server on :3000</p>
          </div>
        </div>
      )}

      {(modelStatus === 'error' || modelStatus === 'no-pixi') && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
          <div className="text-center max-w-xs px-4">
            <p className="text-2xl mb-3">⚠️</p>
            <p className="text-sm font-semibold text-gray-700 mb-1">Model Failed to Load</p>
            <p className="text-xs text-gray-500 mb-3">{errorMsg}</p>
            <p className="text-xs text-gray-400">Start the main server on :3000 so /models/ can be proxied.</p>
          </div>
        </div>
      )}
    </div>
  );
});
PreviewPanel.displayName = 'PreviewPanel';
