/**
 * FaceTracker — MediaPipe FaceMesh wrapper
 * ─────────────────────────────────────────────────────────────────────────────
 * Reads Mac camera via MediaPipe FaceMesh, extracts facial parameters, and
 * fires a callback each frame with a FaceTrackingData object.
 *
 * FaceTrackingData shape:
 *   headAngleX   {number} degrees left/right (-30..30)
 *   headAngleY   {number} degrees up/down    (-25..25)
 *   headAngleZ   {number} degrees roll       (-20..20)
 *   eyeOpenL     {number} 0–1
 *   eyeOpenR     {number} 0–1
 *   eyeGazeX     {number} -1 to 1
 *   eyeGazeY     {number} -1 to 1
 *   mouthOpenY   {number} 0–1
 *   browRaiseL   {number} -1 to 1
 *   browRaiseR   {number} -1 to 1
 *   confidence   {number} 0–1
 *
 * Requires (loaded in <head> before this script):
 *   @mediapipe/face_mesh  — https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/
 *   @mediapipe/camera_utils
 *
 * Also exports NullFaceTracker — drop-in replacement returning neutral data.
 *
 * Depends on: nothing (standalone)
 */

// ─── EMA helper ───────────────────────────────────────────────────────────────
function ema(prev, next, alpha) {
  return prev + alpha * (next - prev);
}

// ─── 2D Euclidean distance between two normalized landmarks ──────────────────
function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// ─── Clamp ───────────────────────────────────────────────────────────────────
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// ─── Neutral FaceTrackingData ────────────────────────────────────────────────
const NEUTRAL_DATA = Object.freeze({
  headAngleX: 0, headAngleY: 0, headAngleZ: 0,
  eyeOpenL: 1,   eyeOpenR: 1,
  eyeGazeX: 0,   eyeGazeY: 0,
  mouthOpenY: 0,
  browRaiseL: 0, browRaiseR: 0,
  confidence: 1,
});

// ─── Eye Aspect Ratio ─────────────────────────────────────────────────────────
// EAR = (|p2-p6| + |p3-p5|) / (2 * |p1-p4|)
// Open eye ≈ 0.30–0.40, closed ≈ 0.10–0.18
function eyeAspectRatio(lm, p1, p2, p3, p4, p5, p6) {
  const vertical   = dist2(lm[p2], lm[p6]) + dist2(lm[p3], lm[p5]);
  const horizontal = 2 * dist2(lm[p1], lm[p4]);
  return horizontal > 0 ? vertical / horizontal : 0.30;
}

function earToOpen(ear) {
  // Normalize: 0.15 = fully closed, 0.35 = fully open
  return clamp((ear - 0.15) / (0.35 - 0.15), 0, 1);
}

// ─── Iris center (requires refineLandmarks: true — landmarks 468–477) ────────
function irisCenter(lm, start) {
  let x = 0, y = 0;
  for (let i = start; i < start + 5; i++) { x += lm[i].x; y += lm[i].y; }
  return { x: x / 5, y: y / 5 };
}

// ─── FaceTracker ─────────────────────────────────────────────────────────────

class FaceTracker {
  /**
   * @param {function(FaceTrackingData): void} onFrame - Called each tracked frame
   */
  constructor(onFrame) {
    this._onFrame    = onFrame;
    this._faceMesh   = null;
    this._camera     = null;
    this._video      = null;
    this._running    = false;

    // EMA smoothed output — seeded at neutral
    this._smooth = { ...NEUTRAL_DATA };

    // Calibration offsets (subtracted from raw values)
    this._calib = {
      headAngleX: 0, headAngleY: 0, headAngleZ: 0,
      browRaiseL: 0, browRaiseR: 0,
    };

    // Calibration accumulator
    this._calibFrames  = [];
    this._calibrating  = false;
    this._calibResolve = null;

    // Low-confidence tracking
    this._lowConfCount = 0;       // consecutive frames below threshold
    this._fadeAlpha    = 0;       // 0 = use tracking, 1 = use neutral
    this._lastFrameTime = 0;

    // Dead zone: skip tiny updates (reduces jitter)
    this._DEAD_ZONE = 0.008;
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /** Request camera and start the FaceMesh pipeline. */
  async start() {
    // Create hidden video element
    this._video = document.createElement('video');
    this._video.style.display = 'none';
    document.body.appendChild(this._video);

    // Init FaceMesh
    this._faceMesh = new FaceMesh({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });

    this._faceMesh.setOptions({
      maxNumFaces:            1,
      refineLandmarks:        true, // enables iris landmarks 468–477
      minDetectionConfidence: 0.5,
      minTrackingConfidence:  0.5,
    });

    this._faceMesh.onResults((results) => this._handleResults(results));

    // Start camera
    this._camera = new Camera(this._video, {
      onFrame: async () => {
        if (this._faceMesh) {
          await this._faceMesh.send({ image: this._video });
        }
      },
      width: 640,
      height: 480,
    });

    await this._camera.start();
    this._running = true;
  }

  /** Stop the camera and FaceMesh pipeline. */
  stop() {
    this._running = false;
    if (this._camera) {
      this._camera.stop();
      this._camera = null;
    }
    if (this._video) {
      this._video.remove();
      this._video = null;
    }
    this._faceMesh = null;
  }

  /**
   * Sample 60 frames and store neutral offsets for head angle and brow.
   * @returns {Promise<void>}
   */
  async calibrate() {
    this._calibFrames = [];
    this._calibrating = true;

    await new Promise((resolve) => {
      this._calibResolve = resolve;
    });

    // Average the 60 samples
    const n = this._calibFrames.length;
    if (n === 0) return;

    const sum = this._calibFrames.reduce((acc, f) => ({
      headAngleX: acc.headAngleX + f.headAngleX,
      headAngleY: acc.headAngleY + f.headAngleY,
      headAngleZ: acc.headAngleZ + f.headAngleZ,
      browRaiseL: acc.browRaiseL + f.browRaiseL,
      browRaiseR: acc.browRaiseR + f.browRaiseR,
    }), { headAngleX: 0, headAngleY: 0, headAngleZ: 0, browRaiseL: 0, browRaiseR: 0 });

    this._calib = {
      headAngleX: sum.headAngleX / n,
      headAngleY: sum.headAngleY / n,
      headAngleZ: sum.headAngleZ / n,
      browRaiseL: sum.browRaiseL / n,
      browRaiseR: sum.browRaiseR / n,
    };

    console.log('[FaceTracker] Calibrated:', this._calib);
  }

  // ─── Internal ────────────────────────────────────────────────────────────────

  _handleResults(results) {
    const now = performance.now();
    const dt  = Math.min((now - (this._lastFrameTime || now)) / 1000, 0.05);
    this._lastFrameTime = now;

    const detected = results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0;

    if (!detected) {
      this._lowConfCount++;
    } else {
      this._lowConfCount = 0;
    }

    // Fade to neutral when confidence has been low for >10 consecutive frames
    if (this._lowConfCount > 10) {
      this._fadeAlpha = clamp(this._fadeAlpha + dt / 0.5, 0, 1); // ramp over 500ms
    } else {
      this._fadeAlpha = clamp(this._fadeAlpha - dt / 0.1, 0, 1); // snap back quickly
    }

    let raw;
    if (detected) {
      raw = this._extractLandmarks(results.multiFaceLandmarks[0]);
    } else {
      raw = { ...NEUTRAL_DATA, confidence: 0 };
    }

    // Blend toward neutral when fading
    const data = this._fadeAlpha > 0
      ? this._blendToNeutral(raw, this._fadeAlpha)
      : raw;

    // Apply EMA smoothing
    const s = this._smooth;
    const applyEma = (key, alpha, newVal) => {
      const delta = newVal - s[key];
      if (Math.abs(delta) < this._DEAD_ZONE) return; // dead zone
      s[key] = ema(s[key], newVal, alpha);
    };

    applyEma('headAngleX', 0.35, data.headAngleX);
    applyEma('headAngleY', 0.35, data.headAngleY);
    applyEma('headAngleZ', 0.35, data.headAngleZ);
    applyEma('eyeOpenL',   0.6,  data.eyeOpenL);
    applyEma('eyeOpenR',   0.6,  data.eyeOpenR);
    applyEma('eyeGazeX',   0.25, data.eyeGazeX);
    applyEma('eyeGazeY',   0.25, data.eyeGazeY);
    applyEma('mouthOpenY', 0.5,  data.mouthOpenY);
    applyEma('browRaiseL', 0.45, data.browRaiseL);
    applyEma('browRaiseR', 0.45, data.browRaiseR);
    s.confidence = data.confidence;

    // Collect calibration samples
    if (this._calibrating) {
      this._calibFrames.push({
        headAngleX: data.headAngleX,
        headAngleY: data.headAngleY,
        headAngleZ: data.headAngleZ,
        browRaiseL: data.browRaiseL,
        browRaiseR: data.browRaiseR,
      });
      if (this._calibFrames.length >= 60) {
        this._calibrating = false;
        if (this._calibResolve) {
          this._calibResolve();
          this._calibResolve = null;
        }
      }
    }

    this._onFrame({ ...this._smooth });
  }

  _extractLandmarks(lm) {
    // ── Head angles ──────────────────────────────────────────────────────────
    // Face edges: left=234, right=454, nose tip=1, chin=152, forehead≈10
    const leftEdge  = lm[234];
    const rightEdge = lm[454];
    const noseTip   = lm[1];
    const chin      = lm[152];
    const forehead  = lm[10];

    const faceCX    = (leftEdge.x + rightEdge.x) / 2;
    const faceCY    = (leftEdge.y + rightEdge.y) / 2;
    const faceWidth = Math.abs(rightEdge.x - leftEdge.x);
    const faceHeight = Math.abs(chin.y - forehead.y) || 0.001;

    // Left-right: nose deviation from horizontal center
    const rawAngleX = ((noseTip.x - faceCX) / faceWidth) * 50;
    // Up-down: nose deviation from vertical center
    const rawAngleY = ((noseTip.y - faceCY) / faceHeight) * 35;
    // Roll: ear height difference (negate so tilt right = positive Z)
    const rawAngleZ = -((leftEdge.y - rightEdge.y) / faceWidth) * 50;

    const headAngleX = rawAngleX - this._calib.headAngleX;
    const headAngleY = rawAngleY - this._calib.headAngleY;
    const headAngleZ = rawAngleZ - this._calib.headAngleZ;

    // ── Eye open (EAR) ───────────────────────────────────────────────────────
    // Left:  33,160,158,133,153,144
    // Right: 362,385,387,263,373,380
    const earL  = eyeAspectRatio(lm, 33, 160, 158, 133, 153, 144);
    const earR  = eyeAspectRatio(lm, 362, 385, 387, 263, 373, 380);
    const eyeOpenL = earToOpen(earL);
    const eyeOpenR = earToOpen(earR);

    // ── Eye gaze (iris — landmarks 468–477, requires refineLandmarks) ────────
    let eyeGazeX = 0;
    let eyeGazeY = 0;
    if (lm.length > 477) {
      const irisL  = irisCenter(lm, 468); // left iris
      const irisR  = irisCenter(lm, 473); // right iris

      // Eye bounding centers from corner landmarks
      const eyeLCenter = {
        x: (lm[33].x + lm[133].x) / 2,
        y: (lm[33].y + lm[133].y) / 2,
      };
      const eyeRCenter = {
        x: (lm[362].x + lm[263].x) / 2,
        y: (lm[362].y + lm[263].y) / 2,
      };

      const eyeLWidth = dist2(lm[33], lm[133]) * 0.5 || 0.001;
      const eyeRWidth = dist2(lm[362], lm[263]) * 0.5 || 0.001;

      const gazeXL = (irisL.x - eyeLCenter.x) / eyeLWidth;
      const gazeXR = (irisR.x - eyeRCenter.x) / eyeRWidth;
      const gazeYL = (irisL.y - eyeLCenter.y) / eyeLWidth;
      const gazeYR = (irisR.y - eyeRCenter.y) / eyeRWidth;

      eyeGazeX = clamp((gazeXL + gazeXR) / 2, -1, 1);
      eyeGazeY = clamp((gazeYL + gazeYR) / 2, -1, 1);
    }

    // ── Mouth open ───────────────────────────────────────────────────────────
    // Landmark 13 = upper inner lip, 14 = lower inner lip
    const mouthDist  = dist2(lm[13], lm[14]);
    const mouthOpenY = clamp(mouthDist / faceHeight * 4, 0, 1);

    // ── Brow raise ───────────────────────────────────────────────────────────
    // Left brow landmark 70 vs eye landmark 159
    // Right brow landmark 300 vs eye landmark 386
    // Higher brow = smaller y (in normalized coords) → positive raise
    const browRaiseLRaw = ((lm[159].y - lm[70].y) / faceHeight) * 6;
    const browRaiseRRaw = ((lm[386].y - lm[300].y) / faceHeight) * 6;

    const browRaiseL = clamp(browRaiseLRaw - this._calib.browRaiseL, -1, 1);
    const browRaiseR = clamp(browRaiseRRaw - this._calib.browRaiseR, -1, 1);

    return {
      headAngleX: clamp(headAngleX, -30, 30),
      headAngleY: clamp(headAngleY, -25, 25),
      headAngleZ: clamp(headAngleZ, -20, 20),
      eyeOpenL,
      eyeOpenR,
      eyeGazeX,
      eyeGazeY,
      mouthOpenY,
      browRaiseL,
      browRaiseR,
      confidence: 1,
    };
  }

  _blendToNeutral(data, alpha) {
    return {
      headAngleX: data.headAngleX * (1 - alpha),
      headAngleY: data.headAngleY * (1 - alpha),
      headAngleZ: data.headAngleZ * (1 - alpha),
      eyeOpenL:   data.eyeOpenL + (1 - data.eyeOpenL) * alpha,
      eyeOpenR:   data.eyeOpenR + (1 - data.eyeOpenR) * alpha,
      eyeGazeX:   data.eyeGazeX  * (1 - alpha),
      eyeGazeY:   data.eyeGazeY  * (1 - alpha),
      mouthOpenY: data.mouthOpenY * (1 - alpha),
      browRaiseL: data.browRaiseL * (1 - alpha),
      browRaiseR: data.browRaiseR * (1 - alpha),
      confidence: data.confidence * (1 - alpha),
    };
  }
}

// ─── NullFaceTracker ──────────────────────────────────────────────────────────
// Drop-in replacement used when camera access is denied or unavailable.
// Implements the same interface but always returns neutral face data.

class NullFaceTracker {
  constructor(onFrame) {
    this._onFrame = onFrame;
    this._ticker  = null;
  }

  async start() {
    // Emit neutral data at ~30fps so the app wiring still works
    this._ticker = setInterval(() => {
      this._onFrame({ ...NEUTRAL_DATA });
    }, 33);
  }

  stop() {
    if (this._ticker) {
      clearInterval(this._ticker);
      this._ticker = null;
    }
  }

  async calibrate() {
    // No-op: nothing to calibrate
  }
}
