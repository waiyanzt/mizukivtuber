/**
 * Hana AI Companion — Live2D Takodachi Controller
 * ─────────────────────────────────────────────────
 * Handles:
 *  - Loading the Takodachi Live2D model via pixi-live2d-display
 *  - Playing idle motion on loop
 *  - Mouse/cursor tracking (eyes follow cursor)
 *  - Expression switching based on chat context
 *  - Lip sync simulation when Hana speaks
 *
 * Future extensibility:
 *  - Swap model: change MODEL_PATH to point to a different .model3.json
 *  - Add voice-driven lip sync via Web Audio API amplitude analysis
 *  - Add more expressions mapped to emotional keywords
 *  - Hologram shader effects via PixiJS filters
 */

const MODEL_PATH = '/models/Takodachi/takodachi.model3.json';

// ─── Expression → Keyword Mapping ────────────────────────────────────────────
// Maps Hana's reply keywords to Takodachi expressions
const EXPRESSION_MAP = [
  { keywords: ['blush', 'love', 'cute', 'kawaii', 'sweet', 'thank', 'happy', 'glad', 'yay', '❤', '💕', '😊'], expression: 'Blush' },
  { keywords: ['plead', 'sorry', 'gomen', 'sad', 'miss', 'please', 'help', 'worried', '🥺', '😢', '😭'], expression: 'Plead' },
  { keywords: ['wow', 'amazing', 'surprise', 'really', 'whoa', 'oh!', 'eyes', '😲', '👀', '✨'], expression: 'Eyes Open' },
  { keywords: ['cozy', 'relax', 'coffee', 'tea', 'drink', 'mug', 'warm', 'morning', '☕', '🍵'], expression: 'mug' },
  { keywords: ['sleep', 'tired', 'rest', 'blanket', 'comfy', 'snug', 'night', '😴', '🌙', '💤'], expression: 'blanket' },
  { keywords: ['strong', 'power', 'muscle', 'go', 'fight', 'you can', 'believe', 'cheer', '💪', '🔥'], expression: 'expression1' },
];

// ─── State ────────────────────────────────────────────────────────────────────
let live2dApp = null;
let live2dModel = null;
let isModelLoaded = false;
let lipSyncInterval = null;
let mouseTrackingEnabled = true;

// ─── Initialize Live2D ────────────────────────────────────────────────────────

/**
 * Initializes the Live2D model in the display zone canvas
 * Called once on page load
 */
async function initLive2D() {
  const container = document.getElementById('live2d-container');
  if (!container) {
    console.warn('[Live2D] Container #live2d-container not found');
    return;
  }

  // Check if required libraries are loaded
  if (typeof PIXI === 'undefined' || typeof PIXI.live2d === 'undefined') {
    console.warn('[Live2D] PixiJS or pixi-live2d-display not loaded');
    showFallbackAvatar();
    return;
  }

  try {
    const { Live2DModel } = PIXI.live2d;

    // Create PixiJS application
    live2dApp = new PIXI.Application({
      view: document.getElementById('live2d-canvas'),
      autoStart: true,
      backgroundAlpha: 0, // Transparent background
      antialias: true,
      resolution: window.devicePixelRatio || 1,
    });

    // Load the Takodachi model
    live2dModel = await Live2DModel.from(MODEL_PATH, {
      autoInteract: false, // We handle interaction manually
    });

    live2dApp.stage.addChild(live2dModel);

    // Scale and position the model to fit the display zone
    fitModelToContainer(container);

    // Start idle motion
    playIdleMotion();

    // Enable mouse tracking
    setupMouseTracking(container);

    // Enable auto eye blink
    live2dModel.internalModel.eyeBlink = {
      blinkingStates: ['EyeOpen', 'EyeHalfOpen', 'EyeClose'],
      blinkInterval: 4000,
      closingMotion: 0.1,
      closedMotion: 0.05,
      openingMotion: 0.15,
    };

    isModelLoaded = true;
    console.log('[Live2D] Takodachi model loaded successfully ✨');

    // Hide fallback, show canvas
    const fallback = document.getElementById('avatar-fallback');
    if (fallback) fallback.style.display = 'none';
    document.getElementById('live2d-canvas').style.opacity = '1';

  } catch (err) {
    console.error('[Live2D] Failed to load model:', err);
    showFallbackAvatar();
  }
}

// ─── Model Sizing ─────────────────────────────────────────────────────────────

function fitModelToContainer(container) {
  if (!live2dModel || !live2dApp) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  live2dApp.renderer.resize(width, height);

  // Scale model to fit height, centered
  const scale = (height * 1.1) / live2dModel.height;
  live2dModel.scale.set(scale);

  // Center horizontally, position slightly lower to show full model
  live2dModel.x = width / 2;
  live2dModel.y = height * 0.55;

  // Set anchor to center
  live2dModel.anchor.set(0.5, 0.5);
}

// ─── Idle Motion ──────────────────────────────────────────────────────────────

function playIdleMotion() {
  if (!live2dModel || !isModelLoaded) return;
  try {
    live2dModel.motion('idle', 0, PIXI.live2d.MotionPriority.IDLE);
  } catch (err) {
    // Idle motion group may not exist — that's okay
    console.log('[Live2D] No idle motion group, using default animation');
  }
}

// ─── Mouse Tracking ───────────────────────────────────────────────────────────

function setupMouseTracking(container) {
  document.addEventListener('mousemove', (e) => {
    if (!live2dModel || !isModelLoaded || !mouseTrackingEnabled) return;

    const rect = container.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // Normalize to -1..1 range
    const normalX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (rect.width / 2)));
    const normalY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (rect.height / 2)));

    // Apply to model parameters (eye tracking + head angle)
    try {
      live2dModel.internalModel.coreModel.setParameterValueById('ParamEyeBallX', normalX);
      live2dModel.internalModel.coreModel.setParameterValueById('ParamEyeBallY', -normalY);
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleX', normalX * 15);
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleY', -normalY * 10);
      live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleZ', normalX * -5);
    } catch (err) {
      // Parameter may not exist — silently ignore
    }
  });
}

// ─── Expression Control ───────────────────────────────────────────────────────

/**
 * Triggers a specific expression by name
 * @param {string} expressionName - Name from model3.json expressions list
 */
function setExpression(expressionName) {
  if (!live2dModel || !isModelLoaded) return;
  try {
    live2dModel.expression(expressionName);
    console.log(`[Live2D] Expression: ${expressionName}`);
  } catch (err) {
    console.warn(`[Live2D] Expression "${expressionName}" not found`);
  }
}

/**
 * Resets to default (no expression)
 */
function resetExpression() {
  if (!live2dModel || !isModelLoaded) return;
  try {
    live2dModel.expression();
  } catch (err) {
    // Silently ignore
  }
}

/**
 * Analyzes Hana's reply text and triggers the appropriate expression
 * @param {string} replyText - Hana's response text
 */
function reactToReply(replyText) {
  if (!isModelLoaded) return;

  const lowerText = replyText.toLowerCase();

  for (const mapping of EXPRESSION_MAP) {
    if (mapping.keywords.some(kw => lowerText.includes(kw))) {
      setExpression(mapping.expression);

      // Reset expression after 4 seconds
      setTimeout(() => {
        resetExpression();
      }, 4000);

      return;
    }
  }

  // No match — just reset to default
  resetExpression();
}

// ─── Lip Sync Simulation ──────────────────────────────────────────────────────

/**
 * Simulates mouth movement while Hana is "speaking"
 * Uses a simple oscillation pattern
 */
function startLipSync() {
  if (!live2dModel || !isModelLoaded) return;

  let t = 0;
  lipSyncInterval = setInterval(() => {
    try {
      // Oscillate mouth open parameter
      const openValue = Math.abs(Math.sin(t * 8)) * 0.8;
      live2dModel.internalModel.coreModel.setParameterValueById('ParamMouthOpenY', openValue);
      t += 0.1;
    } catch (err) {
      // Silently ignore
    }
  }, 50); // ~20fps update
}

/**
 * Stops lip sync and closes mouth
 */
function stopLipSync() {
  if (lipSyncInterval) {
    clearInterval(lipSyncInterval);
    lipSyncInterval = null;
  }

  if (!live2dModel || !isModelLoaded) return;
  try {
    live2dModel.internalModel.coreModel.setParameterValueById('ParamMouthOpenY', 0);
  } catch (err) {
    // Silently ignore
  }
}

// ─── Thinking Animation ───────────────────────────────────────────────────────

/**
 * Plays a subtle "thinking" animation while waiting for Hana's response
 */
function startThinking() {
  if (!live2dModel || !isModelLoaded) return;
  try {
    // Slightly look up and to the side
    live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleY', -8);
    live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleX', 5);
  } catch (err) {
    // Silently ignore
  }
}

/**
 * Returns to normal after thinking
 */
function stopThinking() {
  if (!live2dModel || !isModelLoaded) return;
  try {
    live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleY', 0);
    live2dModel.internalModel.coreModel.setParameterValueById('ParamAngleX', 0);
  } catch (err) {
    // Silently ignore
  }
}

// ─── Fallback ─────────────────────────────────────────────────────────────────

function showFallbackAvatar() {
  const fallback = document.getElementById('avatar-fallback');
  const canvas = document.getElementById('live2d-canvas');
  if (fallback) fallback.style.display = 'flex';
  if (canvas) canvas.style.display = 'none';
  console.log('[Live2D] Showing fallback avatar');
}

// ─── Resize Handler ───────────────────────────────────────────────────────────

window.addEventListener('resize', () => {
  const container = document.getElementById('live2d-container');
  if (container && live2dModel) {
    fitModelToContainer(container);
  }
});

// ─── Public API ───────────────────────────────────────────────────────────────
// Exposed for use by app.js

window.HanaLive2D = {
  init: initLive2D,
  reactToReply,
  setExpression,
  resetExpression,
  startLipSync,
  stopLipSync,
  startThinking,
  stopThinking,
  isLoaded: () => isModelLoaded,
};
