/**
 * IdleLayer — Additive idle animation for Mizuki
 * ─────────────────────────────────────────────────────────────────────────────
 * Three independent systems run every frame and ADD their values on top of
 * whatever EmotionRig has already written to the model parameters.
 *
 *  1. BREATH      — sine wave body sway, period 3.2s
 *  2. BLINK       — Poisson-distributed, supports slow and double blink
 *  3. MICRO-SWAY  — sum of 4 sine waves per axis with irrational frequency
 *                   ratios (prime divisors) so the pattern never repeats
 *
 * Usage:
 *   const idle = new IdleLayer(model);
 *   idle.currentEmotion = emotionRig.currentEmotion; // set each frame
 *   idle.update(dt);   // call AFTER emotionRig.update(dt)
 *
 * Depends on: spring.js (Spring, SPRING_RIGID must be in scope)
 */

class IdleLayer {
  /**
   * @param {object} model - pixi-live2d-display Live2DModel instance
   */
  constructor(model) {
    this._model = model;
    this._time  = 0;

    /** Set this to emotionRig.currentEmotion each frame to suppress blink. */
    this.currentEmotion = 'neutral';

    // ─── Blink state machine ─────────────────────────────────────────────────
    // Spring value: 0 = eyes open, 1 = eyes fully closed
    // We subtract this from ParamEyeLOpen / ParamEyeROpen (which start at 1.0)
    this._blinkSpring  = new Spring(SPRING_RIGID.stiffness, SPRING_RIGID.damping, 0);
    this._blinkState   = 'idle';   // 'idle' | 'closing' | 'closed' | 'opening'
    this._blinkTimer   = 0;        // ms remaining in current phase
    this._nextBlink    = this._poissonMs(3500);
    this._blinkClose   = 80;       // ms for close phase
    this._blinkOpen    = 60;       // ms for open phase
    this._pendingDouble = false;   // double-blink queued
    this._doubleGapMs  = 0;        // wait before second blink

    // ─── Head micro-sway ─────────────────────────────────────────────────────
    // Four sine components per axis. Frequencies chosen as 1/prime so that
    // their periods (7s, 11s, 13s, 17s) share no common multiple within a
    // session — the combined waveform never repeats.
    this._swayFreq = [1 / 7, 1 / 11, 1 / 13, 1 / 17]; // Hz

    // Amplitudes tuned so the running sum stays within ±1.2° X and ±0.8° Y
    this._swayAmpX = [0.45, 0.35, 0.25, 0.15]; // sum = 1.20
    this._swayAmpY = [0.30, 0.24, 0.16, 0.10]; // sum = 0.80

    // Random initial phases so two instances never look identical
    this._swayPhX = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
    this._swayPhY = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Sample a Poisson waiting time in milliseconds.
   * Enforces a minimum gap so blinks never overlap.
   */
  _poissonMs(mean) {
    return Math.max(800, -Math.log(Math.random()) * mean);
  }

  /** Safe accessor for the Live2D core model. */
  _core() {
    try {
      return this._model.internalModel.coreModel;
    } catch {
      return null;
    }
  }

  /**
   * Additively increment a model parameter.
   * Silently ignores unknown parameter IDs.
   */
  _add(core, id, delta) {
    try {
      core.setParameterValueById(id, core.getParameterValueById(id) + delta);
    } catch { /* parameter not present in this model */ }
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Advance all idle systems by dt seconds.
   * Call AFTER emotionRig.update(dt) so values are additive on top.
   * @param {number} dt - Delta time in seconds (already clamped by caller)
   */
  update(dt) {
    this._time += dt;
    const core = this._core();
    if (!core) return;

    this._applyBreath(core);
    this._applyMicroSway(core);
    this._applyBlink(core, dt);
  }

  // ─── Breath ─────────────────────────────────────────────────────────────────

  _applyBreath(core) {
    const period = 3.2; // seconds per full breath cycle
    const t = this._time;

    // Body rocks gently (main breath driver)
    const body = Math.sin((t / period) * Math.PI * 2) * 1.5;

    // Chest lift — slightly phase-shifted so it doesn't peak with the body sway
    const lift = Math.sin((t / period) * Math.PI * 2 + Math.PI * 0.3) * 0.3;

    this._add(core, 'ParamBodyAngleX', body);
    this._add(core, 'ParamAngleY', lift);
  }

  // ─── Head micro-sway ────────────────────────────────────────────────────────

  _applyMicroSway(core) {
    let swX = 0;
    let swY = 0;
    for (let i = 0; i < 4; i++) {
      const angle = this._time * this._swayFreq[i] * Math.PI * 2;
      swX += Math.sin(angle + this._swayPhX[i]) * this._swayAmpX[i];
      swY += Math.sin(angle + this._swayPhY[i]) * this._swayAmpY[i];
    }
    this._add(core, 'ParamAngleX', swX);
    this._add(core, 'ParamAngleY', swY);
  }

  // ─── Blink ──────────────────────────────────────────────────────────────────

  _applyBlink(core, dt) {
    const dtMs = dt * 1000;

    // Surprised: suppress blink entirely, ensure eyes are open
    if (this.currentEmotion === 'surprised') {
      this._blinkSpring.update(0, dt);
      const bv = this._blinkSpring.value;
      this._add(core, 'ParamEyeLOpen', -bv);
      this._add(core, 'ParamEyeROpen', -bv);
      return;
    }

    switch (this._blinkState) {
      case 'idle':
        // Keep spring at 0 (eyes open) while waiting
        this._blinkSpring.update(0, dt);
        this._nextBlink -= dtMs;

        if (this._nextBlink <= 0) {
          const r = Math.random();
          if (r < 0.08) {
            // Double blink (8%)
            this._pendingDouble = true;
            this._doubleGapMs   = 180;
            this._blinkClose    = 80;
            this._blinkOpen     = 60;
          } else if (r < 0.28) {
            // Slow blink (20%)
            this._pendingDouble = false;
            this._blinkClose    = 200;
            this._blinkOpen     = 150;
          } else {
            // Normal blink (72%)
            this._pendingDouble = false;
            this._blinkClose    = 80;
            this._blinkOpen     = 60;
          }
          this._blinkState = 'closing';
          this._blinkTimer = this._blinkClose;
        }
        break;

      case 'closing':
        this._blinkTimer -= dtMs;
        this._blinkSpring.update(1, dt); // spring toward closed
        if (this._blinkTimer <= 0) {
          this._blinkState = 'closed';
          this._blinkTimer = 16; // ~1 frame hold at full close
        }
        break;

      case 'closed':
        this._blinkTimer -= dtMs;
        this._blinkSpring.update(1, dt); // stay closed
        if (this._blinkTimer <= 0) {
          this._blinkState = 'opening';
          this._blinkTimer = this._blinkOpen;
        }
        break;

      case 'opening':
        this._blinkTimer -= dtMs;
        this._blinkSpring.update(0, dt); // spring back to open
        if (this._blinkTimer <= 0) {
          if (this._pendingDouble) {
            // Queue second blink after gap
            this._pendingDouble = false;
            this._blinkState    = 'idle';
            this._nextBlink     = this._doubleGapMs;
          } else {
            // Normal: wait for next Poisson event
            this._blinkState = 'idle';
            this._nextBlink  = this._poissonMs(3500);
            // Reset durations to normal defaults
            this._blinkClose = 80;
            this._blinkOpen  = 60;
          }
        }
        break;
    }

    // Apply: spring value 1 = fully closed → subtract from eye-open parameter
    // EmotionRig already set ParamEyeLOpen to the emotion target; we reduce it
    const bv = this._blinkSpring.value;
    this._add(core, 'ParamEyeLOpen', -bv);
    this._add(core, 'ParamEyeROpen', -bv);
  }
}
