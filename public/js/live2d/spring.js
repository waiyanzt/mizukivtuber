/**
 * Spring Physics
 * ─────────────────────────────────────────────────────────────────────────────
 * Damped spring simulation for smooth, physically plausible Live2D transitions.
 * Use instead of lerp — gives natural overshoot, organic feel, no snapping.
 *
 * Integration (semi-implicit Euler):
 *   a        = stiffness × (target − position) − damping × velocity
 *   velocity += a × dt
 *   position += velocity × dt
 *
 * Preset guide:
 *   SPRING_SNAPPY  — fast face expressions
 *   SPRING_SMOOTH  — head / body tracking
 *   SPRING_FLOATY  — hair, accessories
 *   SPRING_RIGID   — blink (very fast snap-close)
 */

class Spring {
  /**
   * @param {number} stiffness    - Spring stiffness (higher = faster response)
   * @param {number} damping      - Damping coefficient (higher = less bounce)
   * @param {number} initialValue - Starting position (default 0)
   */
  constructor(stiffness, damping, initialValue = 0) {
    this._pos      = initialValue;
    this._vel      = 0;
    this.stiffness = stiffness;
    this.damping   = damping;
  }

  /**
   * Advance spring toward target by dt seconds.
   * dt is clamped to 0.05 to prevent explosion on tab switch.
   * @param {number} target - Where the spring is pulling toward
   * @param {number} dt     - Delta time in seconds
   * @returns {number}      - Current position after update
   */
  update(target, dt) {
    const safeDt = Math.min(dt, 0.05);
    const a = this.stiffness * (target - this._pos) - this.damping * this._vel;
    this._vel += a * safeDt;
    this._pos += this._vel * safeDt;
    return this._pos;
  }

  /**
   * Instantly set position and zero velocity. No animation.
   * Use for initialization or hard scene cuts only.
   * @param {number} value
   */
  snap(value) {
    this._pos = value;
    this._vel = 0;
  }

  /** Current position. */
  get value() {
    return this._pos;
  }
}

// ─── Compound Springs ─────────────────────────────────────────────────────────

class SpringVec2 {
  /**
   * @param {number} stiffness
   * @param {number} damping
   * @param {number} ix - Initial x
   * @param {number} iy - Initial y
   */
  constructor(stiffness, damping, ix = 0, iy = 0) {
    this.x = new Spring(stiffness, damping, ix);
    this.y = new Spring(stiffness, damping, iy);
  }

  update(tx, ty, dt) {
    this.x.update(tx, dt);
    this.y.update(ty, dt);
  }

  snap(x, y) {
    this.x.snap(x);
    this.y.snap(y);
  }
}

class SpringVec3 {
  /**
   * @param {number} stiffness
   * @param {number} damping
   * @param {number} ix - Initial x
   * @param {number} iy - Initial y
   * @param {number} iz - Initial z
   */
  constructor(stiffness, damping, ix = 0, iy = 0, iz = 0) {
    this.x = new Spring(stiffness, damping, ix);
    this.y = new Spring(stiffness, damping, iy);
    this.z = new Spring(stiffness, damping, iz);
  }

  update(tx, ty, tz, dt) {
    this.x.update(tx, dt);
    this.y.update(ty, dt);
    this.z.update(tz, dt);
  }

  snap(x, y, z) {
    this.x.snap(x);
    this.y.snap(y);
    this.z.snap(z);
  }
}

// ─── Presets ──────────────────────────────────────────────────────────────────

const SPRING_SNAPPY = { stiffness: 200, damping: 18 }; // expressions
const SPRING_SMOOTH = { stiffness: 80,  damping: 14 }; // head tracking
const SPRING_FLOATY = { stiffness: 35,  damping: 8  }; // hair physics
const SPRING_RIGID  = { stiffness: 350, damping: 25 }; // blink
