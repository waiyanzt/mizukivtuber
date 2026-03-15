/**
 * EmotionRig — Spring-based Live2D facial expression controller
 * ─────────────────────────────────────────────────────────────────────────────
 * Drives Mizuki's Live2D parameters from emotion states and face tracking data.
 * Every parameter goes through a Spring — nothing ever snaps (unless
 * setEmotion(tag, true) is called explicitly for hard scene cuts).
 *
 * Layering model:
 *   1. EmotionRig.update(dt) resolves spring values → writes to model
 *   2. Face tracking values are ADDED on top at max 70% influence
 *   3. IdleLayer.update(dt) adds breath/sway/blink on top of that
 *
 * Usage:
 *   const rig = new EmotionRig(model);
 *   rig.setEmotion('joy');
 *   // each frame:
 *   rig.setFaceData(faceTrackingData);
 *   rig.update(dt);
 *
 * Depends on: spring.js (Spring, SPRING_SNAPPY, SPRING_SMOOTH in scope)
 */

// ─── Parameter → Live2D ID mapping ───────────────────────────────────────────

const PARAM_IDS = {
  browL:       'ParamBrowLY',
  browR:       'ParamBrowRY',
  browLAngle:  'ParamBrowLAngle',  // inner brow tilt: -1 = angry slam, +1 = sad raise
  browRAngle:  'ParamBrowRAngle',
  browLForm:   'ParamBrowLForm',   // brow shape: -1 = pinched, +1 = arched/soft
  browRForm:   'ParamBrowRForm',
  eyeSmileL:   'ParamEyeLSmile',
  eyeSmileR:   'ParamEyeRSmile',
  eyeStare:    'Param49',          // wide-eye stare shape (surprised)
  eyeOpenL:    'ParamEyeLOpen',
  eyeOpenR:    'ParamEyeROpen',
  mouthForm:   'ParamMouthForm',
  mouthOpenY:  'ParamMouthOpenY',
  cheek:       'ParamCheek',
  bodyAngleX:  'ParamBodyAngleX',
  bodyAngleY:  'ParamBodyAngleY',
  bodyAngleZ:  'ParamBodyAngleZ',
  eyeGazeX:    'ParamEyeBallX',
  eyeGazeY:    'ParamEyeBallY',
};

// Neutral baseline for each parameter.
// Parameters not listed here default to 0.
const PARAM_NEUTRAL = {
  eyeOpenL: 1,
  eyeOpenR: 1,
};

// Which parameters use SPRING_SMOOTH (body angles) vs SPRING_SNAPPY (face)
const BODY_PARAMS = new Set(['bodyAngleX', 'bodyAngleY', 'bodyAngleZ']);

// ─── Emotion blend table ──────────────────────────────────────────────────────
// Values are absolute targets for their parameter.
// Parameters not listed default to PARAM_NEUTRAL (or 0).
// transitionSpeed: lower = faster (time in seconds to reach target)
// overshoot:       0–1 scale of how much the spring undershoots damping

const EMOTIONS = {
  joy: {
    browL: 0.4, browR: 0.4,
    browLForm: 0.2, browRForm: 0.2,       // soft arched brow shape for happiness
    eyeSmileL: 0.9, eyeSmileR: 0.9,
    eyeOpenL: 0.8, eyeOpenR: 0.8,         // smile squint closes eye slightly
    mouthForm: 0.9,
    cheek: 0.6,
    bodyAngleY: 3,
    transitionSpeed: 0.25, overshoot: 0.15,
  },
  shy: {
    browL: 0.1, browR: 0.1,
    browLAngle: 0.4, browRAngle: 0.4,     // inner brows raised: worried/flustered
    browLForm: 0.3, browRForm: 0.3,
    eyeSmileL: 0.4, eyeSmileR: 0.4,
    eyeOpenL: 0.7, eyeOpenR: 0.7,
    mouthForm: 0.3,
    cheek: 0.9,
    bodyAngleX: -3, bodyAngleY: -5,
    transitionSpeed: 0.35, overshoot: 0.08,
  },
  sad: {
    browL: -0.6, browR: -0.6,
    browLAngle: 0.6, browRAngle: 0.6,     // inner brow corners UP: the sad look
    browLForm: 0.3, browRForm: 0.3,       // soft pinched shape
    eyeOpenL: 0.6, eyeOpenR: 0.6,
    mouthForm: -0.7,
    bodyAngleY: -4, bodyAngleX: 2,
    transitionSpeed: 0.6, overshoot: 0.0,
  },
  angry: {
    browL: -0.9, browR: -0.9,
    browLAngle: -0.9, browRAngle: -0.9,   // inner brows slammed DOWN: the V-brow
    browLForm: -0.5, browRForm: -0.5,     // pinched/harsh shape
    eyeOpenL: 1.1, eyeOpenR: 1.1,
    mouthForm: -0.5,
    bodyAngleX: -5,
    transitionSpeed: 0.2, overshoot: 0.2,
  },
  surprised: {
    browL: 1.0, browR: 1.0,
    eyeStare: 1.0,                         // Param49: distinctive wide-eye shape
    eyeOpenL: 1.3, eyeOpenR: 1.3,
    mouthForm: 0.2, mouthOpenY: 0.4,
    bodyAngleY: 5,
    transitionSpeed: 0.15, overshoot: 0.25,
  },
  thinking: {
    browL: 0.3, browR: -0.1,
    browLAngle: 0.2, browRAngle: -0.1,    // asymmetric tilt: quizzical/curious
    eyeGazeX: 0.3, eyeGazeY: -0.2,
    mouthForm: -0.1,
    bodyAngleX: 3, bodyAngleZ: -2,
    transitionSpeed: 0.4, overshoot: 0.05,
  },
  excited: {
    browL: 0.7, browR: 0.7,
    browLForm: 0.1, browRForm: 0.1,
    eyeSmileL: 0.4, eyeSmileR: 0.4,       // reduced from 0.7: wide eye wins over squint
    eyeOpenL: 1.2, eyeOpenR: 1.2,
    mouthForm: 0.8, mouthOpenY: 0.3,
    bodyAngleY: 6,
    cheek: 0.3,
    transitionSpeed: 0.18, overshoot: 0.3,
  },
  sleepy: {
    browL: -0.2, browR: -0.2,
    eyeOpenL: 0.3, eyeOpenR: 0.3,
    mouthForm: -0.1,
    bodyAngleX: 5, bodyAngleY: -3,
    transitionSpeed: 0.8, overshoot: 0.0,
  },
  neutral: {
    transitionSpeed: 0.4, overshoot: 0.05,
    // All other params implicit at 0 / PARAM_NEUTRAL
  },
};

// ─── EmotionRig ───────────────────────────────────────────────────────────────

class EmotionRig {
  /**
   * @param {object} model - pixi-live2d-display Live2DModel instance
   */
  constructor(model) {
    this._model    = model;
    this._emotion  = 'neutral';
    this._faceData = null;

    // One spring per parameter key (not per Live2D ID)
    this._springs = {};
    for (const key of Object.keys(PARAM_IDS)) {
      const neutral = PARAM_NEUTRAL[key] !== undefined ? PARAM_NEUTRAL[key] : 0;
      const preset  = BODY_PARAMS.has(key) ? SPRING_SMOOTH : SPRING_SNAPPY;
      const spring  = new Spring(preset.stiffness, preset.damping, neutral);
      this._springs[key] = spring;
    }
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Transition to a new emotion.
   * @param {string}  tag       - One of the keys in EMOTIONS
   * @param {boolean} immediate - If true, snap with no animation (scene cuts)
   */
  setEmotion(tag, immediate = false) {
    const emotion = EMOTIONS[tag] || EMOTIONS.neutral;
    this._emotion = EMOTIONS[tag] ? tag : 'neutral';

    // Compute spring stiffness/damping for this emotion's speed profile
    // Reference transitionSpeed = 0.3 → produces base preset values
    const REF_SPEED = 0.3;
    const speedRatio = REF_SPEED / Math.max(emotion.transitionSpeed, 0.05);
    const ov = emotion.overshoot || 0;

    for (const key of Object.keys(PARAM_IDS)) {
      const spring  = this._springs[key];
      const neutral = PARAM_NEUTRAL[key] !== undefined ? PARAM_NEUTRAL[key] : 0;
      const target  = emotion[key] !== undefined ? emotion[key] : neutral;

      if (immediate) {
        spring._target = target;
        spring.snap(target);
      } else {
        // Reconfigure spring for this emotion's transition personality
        if (BODY_PARAMS.has(key)) {
          spring.stiffness = Math.min(SPRING_SMOOTH.stiffness * speedRatio, 400);
          spring.damping   = Math.max(SPRING_SMOOTH.damping * (1 - ov * 0.4), 4);
        } else {
          spring.stiffness = Math.min(SPRING_SNAPPY.stiffness * speedRatio, 600);
          spring.damping   = Math.max(SPRING_SNAPPY.damping * (1 - ov * 0.6), 4);
        }
        // Target is set; update() will drive the spring toward it each frame
        this._springs[key]._target = target; // store target for update()
      }
    }
  }

  /**
   * Store latest face tracking data. Applied additively in update().
   * @param {FaceTrackingData} data
   */
  setFaceData(data) {
    this._faceData = data;
  }

  /**
   * Advance springs and write values to model. Call once per frame.
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    const core = this._getCore();
    if (!core) return;

    const emotion = EMOTIONS[this._emotion] || EMOTIONS.neutral;

    for (const key of Object.keys(PARAM_IDS)) {
      const spring  = this._springs[key];
      const neutral = PARAM_NEUTRAL[key] !== undefined ? PARAM_NEUTRAL[key] : 0;
      const target  = spring._target !== undefined
        ? spring._target
        : (emotion[key] !== undefined ? emotion[key] : neutral);

      const value = spring.update(target, dt);

      try {
        core.setParameterValueById(PARAM_IDS[key], value);
      } catch { /* parameter not in this model */ }
    }

    // Face tracking — additive on top, max 70% influence
    if (this._faceData) {
      this._applyFaceTracking(core);
    }
  }

  /** The currently active emotion tag. Read by IdleLayer for blink suppression. */
  get currentEmotion() {
    return this._emotion;
  }

  // ─── Internal ────────────────────────────────────────────────────────────────

  _getCore() {
    try {
      return this._model.internalModel.coreModel;
    } catch {
      return null;
    }
  }

  _add(core, id, delta) {
    try {
      core.setParameterValueById(id, core.getParameterValueById(id) + delta);
    } catch { /* ignore unknown params */ }
  }

  _applyFaceTracking(core) {
    const fd = this._faceData;
    const fi = 0.7; // max face tracking influence

    // ── Coordinate note ───────────────────────────────────────────────────────
    // MediaPipe runs on the raw (non-mirrored) camera feed. In that frame the
    // user's right side is on image-left, so all horizontal values arrive with
    // the opposite sign to what Live2D expects. Because Mizuki faces the user
    // ("her left is your right"), every horizontal / roll component is negated,
    // and left-right pairs are swapped.

    // Head rotation — negate X (yaw) and Z (roll); Y (pitch) is unaffected
    this._add(core, 'ParamAngleX',   -fd.headAngleX / 30 * 15 * fi);
    this._add(core, 'ParamAngleY',    fd.headAngleY / 25 * 10 * fi);
    this._add(core, 'ParamAngleZ',   -fd.headAngleZ / 20 * 10 * fi);

    // Eye gaze — negate X; Y already negated (image Y increases downward)
    this._add(core, 'ParamEyeBallX', -fd.eyeGazeX * fi);
    this._add(core, 'ParamEyeBallY', -fd.eyeGazeY * fi);

    // Brows — user's left brow is Mizuki's right brow, so swap L↔R
    this._add(core, 'ParamBrowLY',    fd.browRaiseR * fi);
    this._add(core, 'ParamBrowRY',    fd.browRaiseL * fi);

    // Mouth open — symmetric, no swap needed
    this._add(core, 'ParamMouthOpenY', fd.mouthOpenY * fi);

    // Eye open — swap L↔R for the same facing-direction reason
    this._add(core, 'ParamEyeLOpen', (fd.eyeOpenR - 1) * fi);
    this._add(core, 'ParamEyeROpen', (fd.eyeOpenL - 1) * fi);
  }
}
