/**
 * Live2D Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles the Live2D model rendering, animations, and interactions.
 * Reads model path and expression mappings from CompanionConfig.
 *
 * Future extensibility:
 *  - Swap model: update CompanionConfig.modelPath
 *  - Add expressions: update CompanionConfig.expressions
 *  - Voice-driven lip sync: replace startLipSync() with Web Audio API analysis
 *  - Hologram shader: add PixiJS filters to live2dApp.stage
 */

const CompanionLive2D = (() => {
  // ─── State ───────────────────────────────────────────────────────────────────
  let live2dApp = null;
  let live2dModel = null;
  let isModelLoaded = false;
  let lipSyncInterval = null;
  let mouseTrackingEnabled = true;

  // ─── Initialize ──────────────────────────────────────────────────────────────

  async function init() {
    const container = document.getElementById('live2d-container');
    if (!container) {
      console.warn('[Live2D] Container #live2d-container not found');
      return;
    }

    if (typeof PIXI === 'undefined' || typeof PIXI.live2d === 'undefined') {
      console.warn('[Live2D] PixiJS or pixi-live2d-display not loaded');
      showFallback();
      return;
    }

    try {
      const { Live2DModel } = PIXI.live2d;

      live2dApp = new PIXI.Application({
        view: document.getElementById('live2d-canvas'),
        autoStart: true,
        backgroundAlpha: 0,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
      });

      live2dModel = await Live2DModel.from(CompanionConfig.modelPath, {
        autoInteract: false,
      });

      live2dApp.stage.addChild(live2dModel);
      fitModelToContainer(container);
      playIdleMotion();
      setupMouseTracking(container);

      isModelLoaded = true;
      console.log(`[Live2D] ${CompanionConfig.name} model loaded ✨`);

      // Show canvas, hide fallback
      const fallback = document.getElementById('avatar-fallback');
      if (fallback) fallback.style.display = 'none';
      const canvas = document.getElementById('live2d-canvas');
      if (canvas) canvas.style.opacity = '1';

    } catch (err) {
      console.error('[Live2D] Failed to load model:', err);
      showFallback();
    }
  }

  // ─── Model Sizing ────────────────────────────────────────────────────────────

  function fitModelToContainer(container) {
    if (!live2dModel || !live2dApp) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    live2dApp.renderer.resize(width, height);

    const scale = (height * 1.1) / live2dModel.height;
    live2dModel.scale.set(scale);
    live2dModel.x = width / 2;
    live2dModel.y = height * 0.55;
    live2dModel.anchor.set(0.5, 0.5);
  }

  // ─── Idle Motion ─────────────────────────────────────────────────────────────

  function playIdleMotion() {
    if (!live2dModel || !isModelLoaded) return;
    try {
      live2dModel.motion('idle', 0, PIXI.live2d.MotionPriority.IDLE);
    } catch {
      console.log('[Live2D] No idle motion group — using default animation');
    }
  }

  // ─── Mouse Tracking ──────────────────────────────────────────────────────────

  function setupMouseTracking(container) {
    document.addEventListener('mousemove', (e) => {
      if (!live2dModel || !isModelLoaded || !mouseTrackingEnabled) return;

      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const normalX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (rect.width / 2)));
      const normalY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (rect.height / 2)));

      try {
        const core = live2dModel.internalModel.coreModel;
        core.setParameterValueById('ParamEyeBallX', normalX);
        core.setParameterValueById('ParamEyeBallY', -normalY);
        core.setParameterValueById('ParamAngleX', normalX * 15);
        core.setParameterValueById('ParamAngleY', -normalY * 10);
        core.setParameterValueById('ParamAngleZ', normalX * -5);
      } catch {
        // Parameter may not exist — silently ignore
      }
    });
  }

  // ─── Expression Control ──────────────────────────────────────────────────────

  function setExpression(expressionName) {
    if (!live2dModel || !isModelLoaded) return;
    try {
      live2dModel.expression(expressionName);
      console.log(`[Live2D] Expression: ${expressionName}`);
    } catch {
      console.warn(`[Live2D] Expression "${expressionName}" not found`);
    }
  }

  function resetExpression() {
    if (!live2dModel || !isModelLoaded) return;
    try { live2dModel.expression(); } catch { /* ignore */ }
  }

  /**
   * Analyzes reply text and triggers the matching expression from config.
   * @param {string} replyText
   */
  function reactToReply(replyText) {
    if (!isModelLoaded) return;

    const lowerText = replyText.toLowerCase();
    const expressions = CompanionConfig.expressions || [];

    for (const mapping of expressions) {
      if (mapping.keywords.some(kw => lowerText.includes(kw))) {
        setExpression(mapping.expression);
        setTimeout(() => resetExpression(), 4000);
        return;
      }
    }

    resetExpression();
  }

  // ─── Lip Sync ────────────────────────────────────────────────────────────────

  function startLipSync() {
    if (!live2dModel || !isModelLoaded) return;

    let t = 0;
    lipSyncInterval = setInterval(() => {
      try {
        const openValue = Math.abs(Math.sin(t * 8)) * 0.8;
        live2dModel.internalModel.coreModel.setParameterValueById('ParamMouthOpenY', openValue);
        t += 0.1;
      } catch { /* ignore */ }
    }, 50);
  }

  function stopLipSync() {
    if (lipSyncInterval) {
      clearInterval(lipSyncInterval);
      lipSyncInterval = null;
    }
    if (!live2dModel || !isModelLoaded) return;
    try {
      live2dModel.internalModel.coreModel.setParameterValueById('ParamMouthOpenY', 0);
    } catch { /* ignore */ }
  }

  // ─── Thinking Animation ──────────────────────────────────────────────────────

  function startThinking() {
    if (!live2dModel || !isModelLoaded) return;
    try {
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleY', -8);
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleX', 5);
    } catch { /* ignore */ }
  }

  function stopThinking() {
    if (!live2dModel || !isModelLoaded) return;
    try {
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleY', 0);
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleX', 0);
    } catch { /* ignore */ }
  }

  // ─── Fallback ────────────────────────────────────────────────────────────────

  function showFallback() {
    const fallback = document.getElementById('avatar-fallback');
    const canvas = document.getElementById('live2d-canvas');
    if (fallback) fallback.style.display = 'flex';
    if (canvas) canvas.style.display = 'none';
    console.log('[Live2D] Showing fallback avatar');
  }

  // ─── Resize Handler ──────────────────────────────────────────────────────────

  window.addEventListener('resize', () => {
    const container = document.getElementById('live2d-container');
    if (container && live2dModel) fitModelToContainer(container);
  });

  // ─── Public API ──────────────────────────────────────────────────────────────
  return {
    init,
    reactToReply,
    setExpression,
    resetExpression,
    startLipSync,
    stopLipSync,
    startThinking,
    stopThinking,
    isLoaded: () => isModelLoaded,
  };
})();

// Expose globally for backward compatibility and external access
window.CompanionLive2D = CompanionLive2D;
