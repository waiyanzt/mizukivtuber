/**
 * RigController — Mizuki Live2D Parameter Automation
 * ─────────────────────────────────────────────────────────────────────────────
 * Smoothly interpolates facial rig parameters based on Claude emotion output.
 * Runs every frame via the PixiJS ticker.
 *
 * Emotion params are blended toward target values each frame (lerp).
 * Mouse-tracking params (EyeBallX/Y, AngleX/Y/Z) are intentionally excluded
 * so they remain under mouse-tracking control.
 */

// ─── Emotion → Parameter Map ─────────────────────────────────────────────────
// Each state defines the target value for controllable face params.
// Params not listed use the neutral baseline (0 or 1 as appropriate).
// intensity (0–1) passed to setEmotion() scales deviation from neutral.

const NEUTRAL = {
  ParamEyeLOpen:   1,
  ParamEyeROpen:   1,
  ParamEyeLSmile:  0,
  ParamEyeRSmile:  0,
  Param49:         0,   // wide-eye stare
  ParamBrowLY:     0,
  ParamBrowRY:     0,
  ParamBrowLAngle: 0,
  ParamBrowRAngle: 0,
  ParamBrowLForm:  0,
  ParamBrowRForm:  0,
  ParamMouthForm:  0,
  ParamMouthOpenY: 0,
  ParamCheek:      0,
  Param46:         0,   // puffed cheeks
};

const EMOTION_PARAMS = {
  neutral: { ...NEUTRAL },

  happy: {
    ParamEyeLOpen:   0.7,
    ParamEyeROpen:   0.7,
    ParamEyeLSmile:  1,
    ParamEyeRSmile:  1,
    Param49:         0,
    ParamBrowLY:     0.3,
    ParamBrowRY:     0.3,
    ParamBrowLAngle: 0,
    ParamBrowRAngle: 0,
    ParamBrowLForm:  0.2,
    ParamBrowRForm:  0.2,
    ParamMouthForm:  1,
    ParamMouthOpenY: 0,
    ParamCheek:      0.2,
    Param46:         0,
  },

  excited: {
    ParamEyeLOpen:   1,
    ParamEyeROpen:   1,
    ParamEyeLSmile:  0.3,
    ParamEyeRSmile:  0.3,
    Param49:         0.5,
    ParamBrowLY:     0.7,
    ParamBrowRY:     0.7,
    ParamBrowLAngle: 0,
    ParamBrowRAngle: 0,
    ParamBrowLForm:  0,
    ParamBrowRForm:  0,
    ParamMouthForm:  0.8,
    ParamMouthOpenY: 0.4,
    ParamCheek:      0.3,
    Param46:         0,
  },

  sad: {
    ParamEyeLOpen:   0.65,
    ParamEyeROpen:   0.65,
    ParamEyeLSmile:  0,
    ParamEyeRSmile:  0,
    Param49:         0,
    ParamBrowLY:     -0.2,
    ParamBrowRY:     -0.2,
    ParamBrowLAngle: 0.5,
    ParamBrowRAngle: 0.5,
    ParamBrowLForm:  0.3,
    ParamBrowRForm:  0.3,
    ParamMouthForm:  -0.6,
    ParamMouthOpenY: 0,
    ParamCheek:      0,
    Param46:         0,
  },

  plead: {
    ParamEyeLOpen:   0.8,
    ParamEyeROpen:   0.8,
    ParamEyeLSmile:  0,
    ParamEyeRSmile:  0,
    Param49:         0,
    ParamBrowLY:     0.3,
    ParamBrowRY:     0.3,
    ParamBrowLAngle: 0.8,
    ParamBrowRAngle: 0.8,
    ParamBrowLForm:  0.5,
    ParamBrowRForm:  0.5,
    ParamMouthForm:  -0.3,
    ParamMouthOpenY: 0.1,
    ParamCheek:      0.3,
    Param46:         0,
  },

  surprised: {
    ParamEyeLOpen:   1,
    ParamEyeROpen:   1,
    ParamEyeLSmile:  0,
    ParamEyeRSmile:  0,
    Param49:         1,
    ParamBrowLY:     1,
    ParamBrowRY:     1,
    ParamBrowLAngle: 0,
    ParamBrowRAngle: 0,
    ParamBrowLForm:  0,
    ParamBrowRForm:  0,
    ParamMouthForm:  0,
    ParamMouthOpenY: 0.6,
    ParamCheek:      0,
    Param46:         0,
  },

  blush: {
    ParamEyeLOpen:   0.8,
    ParamEyeROpen:   0.8,
    ParamEyeLSmile:  0.5,
    ParamEyeRSmile:  0.5,
    Param49:         0,
    ParamBrowLY:     -0.2,
    ParamBrowRY:     -0.2,
    ParamBrowLAngle: 0,
    ParamBrowRAngle: 0,
    ParamBrowLForm:  0,
    ParamBrowRForm:  0,
    ParamMouthForm:  0.5,
    ParamMouthOpenY: 0,
    ParamCheek:      1,
    Param46:         0,
  },

  cozy: {
    ParamEyeLOpen:   0.3,
    ParamEyeROpen:   0.3,
    ParamEyeLSmile:  0.8,
    ParamEyeRSmile:  0.8,
    Param49:         0,
    ParamBrowLY:     0,
    ParamBrowRY:     0,
    ParamBrowLAngle: 0,
    ParamBrowRAngle: 0,
    ParamBrowLForm:  0.1,
    ParamBrowRForm:  0.1,
    ParamMouthForm:  0.5,
    ParamMouthOpenY: 0,
    ParamCheek:      0.1,
    Param46:         0,
  },

  thinking: {
    ParamEyeLOpen:   0.7,
    ParamEyeROpen:   0.7,
    ParamEyeLSmile:  0,
    ParamEyeRSmile:  0,
    Param49:         0,
    ParamBrowLY:     0.4,
    ParamBrowRY:     -0.1,
    ParamBrowLAngle: 0.2,
    ParamBrowRAngle: -0.1,
    ParamBrowLForm:  0,
    ParamBrowRForm:  0,
    ParamMouthForm:  -0.1,
    ParamMouthOpenY: 0,
    ParamCheek:      0,
    Param46:         0,
  },

  angry: {
    ParamEyeLOpen:   0.7,
    ParamEyeROpen:   0.7,
    ParamEyeLSmile:  0,
    ParamEyeRSmile:  0,
    Param49:         0,
    ParamBrowLY:     -0.3,
    ParamBrowRY:     -0.3,
    ParamBrowLAngle: -0.8,
    ParamBrowRAngle: -0.8,
    ParamBrowLForm:  -0.5,
    ParamBrowRForm:  -0.5,
    ParamMouthForm:  -0.7,
    ParamMouthOpenY: 0,
    ParamCheek:      0,
    Param46:         0,
  },
};

// ─── RigController Singleton ──────────────────────────────────────────────────

const RigController = (() => {
  // Current interpolated values (start at neutral)
  const currentParams = { ...NEUTRAL };

  // Target values for the current emotion
  let targetParams = { ...NEUTRAL };

  // Lerp factor per frame (~60fps → ~120ms transition)
  const LERP = 0.08;

  /**
   * Sets the target emotion state.
   * @param {string} state - Emotion state key
   * @param {number} intensity - 0.0–1.0 multiplier
   */
  function setEmotion(state, intensity = 1) {
    const base = EMOTION_PARAMS[state] || EMOTION_PARAMS.neutral;
    const clampedIntensity = Math.min(1, Math.max(0, intensity));

    // Blend emotion params toward neutral based on intensity
    const newTarget = {};
    for (const key of Object.keys(NEUTRAL)) {
      const neutralVal = NEUTRAL[key];
      const emotionVal = base[key] !== undefined ? base[key] : neutralVal;
      newTarget[key] = neutralVal + (emotionVal - neutralVal) * clampedIntensity;
    }
    targetParams = newTarget;
  }

  /**
   * Called every frame from the PixiJS ticker.
   * Interpolates currentParams toward targetParams and applies to the model.
   * @param {object} coreModel - Live2D InternalModel coreModel
   */
  function tick(coreModel) {
    if (!coreModel) return;

    for (const key of Object.keys(currentParams)) {
      // Lerp toward target
      currentParams[key] += (targetParams[key] - currentParams[key]) * LERP;

      // Apply to model (silently ignore unknown params)
      try {
        coreModel.setParameterValueById(key, currentParams[key]);
      } catch (e) {
        // Param may not exist in this model — ignore
      }
    }
  }

  /**
   * Resets to neutral immediately (no lerp).
   */
  function reset() {
    Object.assign(currentParams, NEUTRAL);
    Object.assign(targetParams, NEUTRAL);
  }

  return { setEmotion, tick, reset };
})();
