/**
 * SpinLayer — Additive 2D spin animation for Mizuki
 * ─────────────────────────────────────────────────────────────────────────────
 * Fakes a full 360° body rotation using 4 timed phases. All parameter changes
 * are ADDITIVE on top of EmotionRig and IdleLayer — resetting all spring values
 * to 0 leaves the model exactly as those layers set it.
 *
 *  Phase 1 — Wind-up  (120ms): lean opposite to spin direction
 *  Phase 2 — Turn     (280ms): head sweeps ±30°, body lags 60ms, hair lags more
 *  Phase 3 — Hit frame (80ms): punchy snap back with spring overshoot
 *  Phase 4 — Settle   (420ms): springs find rest; hard 1200ms timeout fallback
 *
 * Timing multipliers: slow 1.7×, normal 1.0×, fast 0.6×
 *
 * Usage:
 *   const spinLayer = new SpinLayer(model);
 *   // in render loop, after idleLayer.update(dt):
 *   spinLayer.update(dt);
 *   // trigger:
 *   spinLayer.spin({ direction: 'right', speed: 'fast', onHitFrame: myFn });
 *
 * Depends on: spring.js (Spring, SPRING_SNAPPY, SPRING_FLOATY in scope)
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const _SPIN_SPEED_MULT = { slow: 1.7, normal: 1.0, fast: 0.6 };

// Ring-buffer slot offsets at ~60fps (16.7ms per slot).
// Negative index wraps via modulo inside _getHistory().
const _HAIR_SLOTS = {
  front: 4,   // ~67ms  (target: 60ms)
  sideR: 5,   // ~83ms  (target: 80ms)
  sideL: 6,   // ~100ms (target: 80ms + 20ms heavier-tip extra)
  back:  6,   // ~100ms (target: 100ms)
};

// Amplitude scale per hair group (fraction of body-angle value)
const _HAIR_AMP = { front: 0.6, sideL: 1.0, sideR: 1.0, back: 1.2 };

// ─── SpinLayer ────────────────────────────────────────────────────────────────

class SpinLayer {
  /**
   * @param {object} model   - pixi-live2d-display Live2DModel instance
   * @param {object} springs - Optional preset overrides.
   *                           Recognised keys: SPRING_SNAPPY, SPRING_FLOATY.
   *                           Defaults to the global constants from spring.js.
   */
  constructor(model, springs = {}) {
    this._model = model;

    const snappy = springs.SPRING_SNAPPY || SPRING_SNAPPY;
    const floaty = springs.SPRING_FLOATY || SPRING_FLOATY;

    // Cache preset values for stiffness-boost in phase 3
    this._snappyK = snappy.stiffness;
    this._snappyB = snappy.damping;

    // ─── Body / head springs ─────────────────────────────────────────────────
    // Start at 0; at rest these add nothing to EmotionRig + IdleLayer values.
    this._bodyX  = new Spring(snappy.stiffness, snappy.damping, 0);
    this._angleX = new Spring(snappy.stiffness, snappy.damping, 0);
    this._angleY = new Spring(snappy.stiffness, snappy.damping, 0);

    // ─── Hair springs ────────────────────────────────────────────────────────
    this._hairFront = new Spring(floaty.stiffness, floaty.damping, 0);
    this._hairSideL = new Spring(floaty.stiffness, floaty.damping, 0);
    this._hairSideR = new Spring(floaty.stiffness, floaty.damping, 0);
    this._hairBack  = new Spring(floaty.stiffness, floaty.damping, 0);

    // ─── Spring targets (read by update() every frame) ───────────────────────
    this._tBodyX  = 0;
    this._tAngleX = 0;
    this._tAngleY = 0;

    // ─── Turn-phase sweep descriptor ─────────────────────────────────────────
    // Non-null only during phase 2. update() reads it to continuously drive
    // _tAngleX and _tBodyX from elapsed time rather than fixed targets.
    this._sweep = null;
    // {
    //   startMs:    performance.now() at phase-2 entry
    //   durationMs: 280 * speedMult
    //   fromAngle:  sweep start angle for ParamAngleX  (+30 or -30)
    //   toAngle:    sweep end angle for ParamAngleX    (-30 or +30)
    //   fromBodyX:  body angle at start of phase 2     (wind-up lean value)
    //   toBodyX:    body angle target at end of sweep  (-10 or +10)
    //   bodyLagMs:  60ms — body target delayed by this amount vs head
    // }

    // ─── Body history ring buffer — 8 slots ≈ 130ms at 60fps ────────────────
    // Pre-filled with 0 so hair targets are 0 before any spin (verified safe).
    this._bodyHistory = new Float32Array(8);
    this._histIdx = 0;

    // ─── Spin queue ──────────────────────────────────────────────────────────
    this._spinning = false;
    this._queued   = null; // { direction, speed, onHitFrame, resolve }
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Trigger one full spin animation.
   *
   * If called while a spin is already running, the call is queued (max 1
   * queued at a time — additional calls while the queue is full are dropped).
   *
   * @param {object}   [options]
   * @param {'left'|'right'} [options.direction='right']
   * @param {'slow'|'normal'|'fast'} [options.speed='normal']
   * @param {Function} [options.onHitFrame] - Fired at phase 3 (sound / VFX hook)
   * @returns {Promise<void>} Resolves when the settle phase completes.
   */
  spin({ direction = 'right', speed = 'normal', onHitFrame = null } = {}) {
    return new Promise((resolve) => {
      if (this._spinning) {
        // Allow at most one queued spin; silently drop if already queued
        if (!this._queued) {
          this._queued = { direction, speed, onHitFrame, resolve };
        } else {
          // Queue full — resolve immediately so the caller's promise doesn't hang
          resolve();
        }
        return;
      }
      this._spinning = true;
      this._runSpin(direction, speed, onHitFrame, resolve);
    });
  }

  /**
   * Advance all spin springs and write additive values to the model.
   * Call AFTER idleLayer.update(dt) in the render loop.
   * @param {number} dt - Delta time in seconds (already clamped by caller)
   */
  update(dt) {
    const core = this._core();
    if (!core) return;

    // ── Phase 2 sweep: drive targets continuously from wall-clock time ────────
    if (this._sweep) {
      const s       = this._sweep;
      const elapsed = performance.now() - s.startMs;

      // Head sweep: alpha 0→1 over full phase duration
      const headAlpha = Math.min(elapsed / s.durationMs, 1.0);
      this._tAngleX   = s.fromAngle + (s.toAngle - s.fromAngle) * this._spinEase(headAlpha);

      // Body follows with a 60ms lag
      const bodyAlpha = Math.min(Math.max(elapsed - s.bodyLagMs, 0) / s.durationMs, 1.0);
      this._tBodyX    = s.fromBodyX + (s.toBodyX - s.fromBodyX) * this._spinEase(bodyAlpha);

      // AngleY dips deepest at midpoint (sine arch: 0 → peak → 0)
      this._tAngleY = -Math.sin(headAlpha * Math.PI) * 4;
    }

    // ── Advance body / head springs ─────���─────────────────────────────────────
    const bx = this._bodyX.update(this._tBodyX,   dt);
    const ax = this._angleX.update(this._tAngleX, dt);
    const ay = this._angleY.update(this._tAngleY, dt);

    // ── Ring buffer: record current body-spring value for hair lag ────────────
    this._histIdx = (this._histIdx + 1) % 8;
    this._bodyHistory[this._histIdx] = bx;

    // ── Hair springs driven by lagged body history ────────────────────────────
    const hf = this._hairFront.update(this._getHistory(_HAIR_SLOTS.front) * _HAIR_AMP.front, dt);
    const hl = this._hairSideL.update(this._getHistory(_HAIR_SLOTS.sideL) * _HAIR_AMP.sideL, dt);
    // Right tail mirrors left (negative), reflecting the spin across the body axis
    const hr = this._hairSideR.update(this._getHistory(_HAIR_SLOTS.sideR) * _HAIR_AMP.sideR * -1, dt);
    const hb = this._hairBack.update( this._getHistory(_HAIR_SLOTS.back)  * _HAIR_AMP.back,  dt);

    // ── Additive writes — zeros leave the model untouched ────────────────────
    this._add(core, 'ParamBodyAngleX', bx);
    this._add(core, 'ParamAngleX',     ax);
    this._add(core, 'ParamAngleY',     ay);
    this._add(core, 'ParamHairFront',  hf);
    this._add(core, 'ParamHairSideL',  hl);
    this._add(core, 'ParamHairSideR',  hr);
    this._add(core, 'ParamHairBack',   hb);
  }

  // ─── Internal — async phase sequence ────────────────────────────────────────

  async _runSpin(direction, speed, onHitFrame, resolve) {
    const mult = _SPIN_SPEED_MULT[speed] || 1.0;

    // sign: +1 = right spin, -1 = left spin.
    // In Live2D: positive ParamBodyAngleX leans LEFT, positive ParamAngleX looks RIGHT.
    // Wind-up leans OPPOSITE → if spinning right (sign=+1), bodyAngleX=+8 (lean left).
    const sign = direction === 'left' ? -1 : 1;

    // ── Phase 1: Wind-up (120ms) ──────────────────────────────────────────────
    // Restore normal stiffness (in case we're coming from a fast prior spin)
    this._setBodyStiffness(this._snappyK, this._snappyB);

    this._tBodyX  =  sign * 8;   // lean opposite to spin direction
    this._tAngleX =  sign * 5;   // head tilts same direction as lean
    this._tAngleY = -2;          // slight compress/crouch

    await this._sleep(120 * mult);

    // ── Phase 2: Turn (280ms) ─────────────────────────────────────────────────
    // Head sweeps the full ±30° range; body target moves in sweep, lagging 60ms.
    this._sweep = {
      startMs:    performance.now(),
      durationMs: 280 * mult,
      fromAngle:  sign * 30,    // start: hard-look in spin direction
      toAngle:    sign * -30,   // end: hard-look opposite (post-spin arrival)
      fromBodyX:  this._tBodyX, // continue from wind-up lean
      toBodyX:    sign * -10,   // body follows sweep to opposite extreme
      bodyLagMs:  60,
    };
    // update() now owns _tAngleX and _tBodyX for this phase

    await this._sleep(280 * mult);
    this._sweep = null;
    // _tAngleX / _tBodyX retain the last sweep values for one frame at most;
    // phase 3 overwrites them below immediately.

    // ── Phase 3: Hit frame (80ms) ─────────────────────────────────────────────
    // Boost stiffness for a punchy snap-back; natural spring underdamping
    // produces the ~4–6 unit overshoot described in the spec.
    this._setBodyStiffness(this._snappyK * 1.4, this._snappyB);

    this._tBodyX  = 0;
    this._tAngleX = 0;
    this._tAngleY = 0;

    if (typeof onHitFrame === 'function') {
      try { onHitFrame(); } catch { /* guard against callback errors */ }
    }

    await this._sleep(80 * mult);

    // ── Phase 4: Settle (420ms) ───────────────────────────────────────────────
    // Restore normal spring physics and let everything find rest naturally.
    this._setBodyStiffness(this._snappyK, this._snappyB);

    // All targets already at 0 — springs will oscillate back to rest.
    // Give the body a small velocity kick for the one-rock before settling.
    this._bodyX._vel += sign * 1.5 * 12; // ~±1.5° amplitude rock

    // Wait for springs to go quiet; hard 1200ms fallback handles backgrounded tabs
    // (requestAnimationFrame pauses when the tab is hidden, so _waitSettle stalls).
    await Promise.race([
      this._waitSettle(),
      this._sleep(1200),
    ]);

    // ── Done ──────────────────────────────────────────────────────────────────
    this._spinning = false;
    resolve();

    if (this._queued) {
      const q      = this._queued;
      this._queued = null;
      this._spinning = true;
      this._runSpin(q.direction, q.speed, q.onHitFrame, q.resolve);
    }
  }

  // ─── Internal — helpers ──────────────────────────────────────────────────────

  /**
   * Smoothstep easing with a slight midpoint velocity boost.
   *
   * Base: t² (3 − 2t)   → slow start, peak speed at 0.5, slow end.
   * Boost: sine arch     → adds ≈+0.13 at alpha=0.5, giving the 1.3× push
   *                        at the turn midpoint called for in the spec.
   * Output is clamped to [0, 1].
   */
  _spinEase(alpha) {
    const st    = alpha * alpha * (3 - 2 * alpha);
    const boost = Math.sin(alpha * Math.PI) * 0.13;
    return Math.min(Math.max(st + boost, 0), 1);
  }

  /**
   * Return a body-history value `slots` frames in the past.
   * Ring buffer is 8 slots; no slot offset can be larger than 7.
   */
  _getHistory(slots) {
    return this._bodyHistory[(this._histIdx - slots + 8) % 8];
  }

  /** Set stiffness/damping on both body-driven springs at once. */
  _setBodyStiffness(k, b) {
    this._bodyX.stiffness  = k;
    this._bodyX.damping    = b;
    this._angleX.stiffness = k;
    this._angleX.damping   = b;
  }

  /** Promise that resolves after `ms` milliseconds. */
  _sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  /**
   * Promise that resolves once all body/head spring velocities drop below 0.01.
   * Uses rAF polling — will stall if tab is backgrounded, hence the external
   * 1200ms hard-timeout fallback in _runSpin.
   */
  _waitSettle() {
    return new Promise((resolve) => {
      const check = () => {
        if (
          Math.abs(this._bodyX._vel)  < 0.01 &&
          Math.abs(this._angleX._vel) < 0.01 &&
          Math.abs(this._angleY._vel) < 0.01
        ) {
          resolve();
        } else {
          requestAnimationFrame(check);
        }
      };
      requestAnimationFrame(check);
    });
  }

  /** Safe accessor for the Live2D core model. */
  _core() {
    try {
      return this._model.internalModel.coreModel;
    } catch {
      return null;
    }
  }

  /** Additively increment a model parameter. Silently ignores unknown IDs. */
  _add(core, id, delta) {
    try {
      core.setParameterValueById(id, core.getParameterValueById(id) + delta);
    } catch { /* parameter not present in this model */ }
  }
}
